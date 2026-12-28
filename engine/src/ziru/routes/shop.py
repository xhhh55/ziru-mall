"""المحل: طلباته أول بأول، الفاتورة، الطابعات، وكشف الحساب. صاحب المول يحدد المحل بـ?shop="""

import csv
import io
import secrets
from datetime import date, datetime, timedelta
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Query, Response, status
from fastapi.responses import StreamingResponse

from .. import invoice as inv
from ..auth import NeedStaff, ShopId, digest
from ..common import ERRS, Need, Oid, invoice_pdf, issue, order_of, pdf_response, shop_order
from ..db import many, one
from ..errors import Fail
from ..models import EditPrinter, NewPrinter, NewPrinterOut, Order, Orders, PrintAsk, PrinterOut, Queued, SetStatus, Statement, StatementRow, Status
from ..stream import sse

r = APIRouter(prefix="/v1/shop", tags=["المحل"], responses=ERRS)

PAGE = 50


@r.get("/orders")
async def orders(
    ctx: Need, s: NeedStaff, shop: ShopId, state: Annotated[list[Status] | None, Query(alias="status")] = None, before: datetime | None = None
) -> Orders:
    async with ctx.db.acting(s.id, ctx.ip) as c:
        rows = await many(
            c,
            """select id, shop_id, status, hist, data, created_at from public.orders
               where shop_id = %s and (%s::text[] is null or status = any(%s)) and (%s::timestamptz is null or created_at < %s) order by created_at desc limit %s""",
            shop, state, state, before, before, PAGE + 1,
        )  # fmt: skip
    page = rows[:PAGE]
    return Orders(orders=[Order.model_validate(order_of(x)) for x in page], next=page[-1]["created_at"] if len(rows) > PAGE else None)


@r.post("/orders/{oid}/status")
async def set_status(oid: Oid, b: SetStatus, ctx: Need, s: NeedStaff, shop: ShopId) -> Order:
    async with ctx.db.acting(s.id, ctx.ip) as c:
        await shop_order(c, oid, shop)
        got = await one(c, "select public.set_status(%s, %s) as o", oid, b.status)
    assert got is not None  # noqa: S101
    async with ctx.db.engine() as c:
        await ctx.audit(c, s.id, shop, "order.status", f"{oid} {b.status}")
    return Order.model_validate(got["o"])


@r.get("/orders/{oid}/invoice.pdf", response_class=Response, responses={200: {"content": {"application/pdf": {}}}})
async def invoice(oid: Oid, ctx: Need, s: NeedStaff, shop: ShopId, paper: Annotated[Literal["a4", "80", "58"], Query()] = "a4") -> Response:
    ctx.calm("pdf", 120, s.id)
    async with ctx.db.acting(s.id, ctx.ip) as c:
        o = await shop_order(c, oid, shop)
    row = await issue(ctx, oid, s.id)
    return pdf_response(await invoice_pdf(ctx, row, paper, o["status"] == "cancel"), f"ZIRU-{row['year']}-{row['n']:06d}")


@r.post("/orders/{oid}/print", status_code=status.HTTP_202_ACCEPTED)
async def print_order(oid: Oid, b: PrintAsk, ctx: Need, s: NeedStaff, shop: ShopId) -> Queued:
    """يطبع على طابعة وحدة، أو على كل طابعات المحل."""
    ctx.calm("print", 60, shop)
    async with ctx.db.acting(s.id, ctx.ip) as c:
        o = await shop_order(c, oid, shop)
    if b.kind == "invoice" and o["status"] in ("new", "cancel"):
        raise Fail("early")
    async with ctx.db.engine() as c:
        rows = await many(
            c,
            "insert into engine.print_jobs(printer_id, shop_id, order_id, kind) select id, shop_id, %s, %s from engine.printers where shop_id = %s and (%s::uuid is null or id = %s) returning id",
            oid, b.kind, shop, b.printer, b.printer,
        )  # fmt: skip
        if not rows:
            raise Fail("printer")
        await ctx.audit(c, s.id, shop, "order.print", f"{oid} {b.kind}")
    return Queued(queued=len(rows))


@r.get("/events", response_class=StreamingResponse)
async def events(ctx: Need, s: NeedStaff, shop: ShopId) -> StreamingResponse:
    """خط مفتوح: كل طلب جديد أو حالة تتغير توصل بنفس اللحظة."""
    return sse(ctx.req, ctx.hub, (f"shop:{shop}",), s.exp)


@r.get("/printers")
async def printers(ctx: Need, _s: NeedStaff, shop: ShopId) -> list[PrinterOut]:
    async with ctx.db.engine() as c:
        rows = await many(
            c,
            """select p.id, p.name, p.paper, p.auto, p.created_at, coalesce(p.seen_at > now() - interval '70 seconds', false) as online,
                 count(j.id) filter (where j.state in ('wait','sent')) as waiting, count(j.id) filter (where j.state = 'fail' and j.created_at > now() - interval '1 day') as failed
               from engine.printers p left join engine.print_jobs j on j.printer_id = p.id where p.shop_id = %s group by p.id order by p.created_at""",
            shop,
        )
    return [PrinterOut.model_validate(x) for x in rows]


@r.post("/printers", status_code=status.HTTP_201_CREATED)
async def add_printer(b: NewPrinter, ctx: Need, s: NeedStaff, shop: ShopId) -> NewPrinterOut:
    """يربط طابعة. الرمز ينعرض هنا مرة وحدة، والقاعدة تحفظ بصمته بس."""
    token = "zp_" + secrets.token_urlsafe(32)
    async with ctx.db.engine() as c:
        await c.execute("select pg_advisory_xact_lock(hashtext(%s))", (f"printers|{shop}",))
        n = await one(c, "select count(*) as n from engine.printers where shop_id = %s", shop)
        if n and n["n"] >= 10:
            raise Fail("full")
        row = await one(
            c,
            "insert into engine.printers(shop_id, name, paper, auto, token_hash) values (%s, %s, %s, %s, %s) returning id",
            shop,
            b.name,
            b.paper,
            sorted(b.auto),
            digest(token),
        )
        assert row is not None  # noqa: S101
        await ctx.audit(c, s.id, shop, "printer.add", str(row["id"]))
    return NewPrinterOut(id=row["id"], token=token)


@r.patch("/printers/{pid}", status_code=status.HTTP_204_NO_CONTENT)
async def edit_printer(pid: UUID, b: EditPrinter, ctx: Need, s: NeedStaff, shop: ShopId) -> None:
    async with ctx.db.engine() as c:
        got = await one(
            c,
            "update engine.printers set name = coalesce(%s, name), paper = coalesce(%s, paper), auto = coalesce(%s, auto) where id = %s and shop_id = %s returning id",
            b.name, b.paper, sorted(b.auto) if b.auto is not None else None, pid, shop,
        )  # fmt: skip
        if got is None:
            raise Fail("printer")
        await ctx.audit(c, s.id, shop, "printer.edit", str(pid))


@r.delete("/printers/{pid}", status_code=status.HTTP_204_NO_CONTENT)
async def drop_printer(pid: UUID, ctx: Need, s: NeedStaff, shop: ShopId) -> None:
    """يفصل الطابعة، ورمزها يوگف بنفس اللحظة."""
    async with ctx.db.engine() as c:
        if await one(c, "delete from engine.printers where id = %s and shop_id = %s returning id", pid, shop) is None:
            raise Fail("printer")
        await ctx.audit(c, s.id, shop, "printer.drop", str(pid))


@r.post("/printers/{pid}/test", status_code=status.HTTP_202_ACCEPTED)
async def test_printer(pid: UUID, ctx: Need, _s: NeedStaff, shop: ShopId) -> Queued:
    ctx.calm("print", 60, shop)
    async with ctx.db.engine() as c:
        got = await one(
            c,
            "insert into engine.print_jobs(printer_id, shop_id, kind) select id, shop_id, 'test' from engine.printers where id = %s and shop_id = %s returning id",
            pid,
            shop,
        )
    if got is None:
        raise Fail("printer")
    return Queued(queued=1)


def _cell(v: str) -> str:
    # إكسل يشغّل الخلية اللي تبدي بهاي الرموز كمعادلة
    return "'" + v if v[:1] in "=+-@\t\r" else v


@r.get("/statement", response_model=Statement, responses={200: {"content": {"text/csv": {}}}})
async def statement(  # noqa: PLR0917
    ctx: Need,
    s: NeedStaff,
    shop: ShopId,
    since: date,
    until: date,
    format: Annotated[Literal["json", "csv"], Query()] = "json",
) -> Any:
    """كشف حساب المحل: الطلبات الواصلة بين تاريخين بتوقيت بغداد. CSV يفتح بإكسل."""
    if until < since or until - since > timedelta(days=366):
        raise Fail("bad")
    async with ctx.db.acting(s.id, ctx.ip) as c:
        rows = await many(
            c,
            """select id, created_at as at, status, data->'cust'->>'name' as customer, (data->>'fee')::numeric as fee, (data->>'total')::numeric as total from public.orders
               where shop_id = %s and status in ('done','cancel') and (created_at at time zone 'Asia/Baghdad')::date between %s and %s order by created_at limit 5000""",
            shop, since, until,
        )  # fmt: skip
    done = [x for x in rows if x["status"] == "done"]
    async with ctx.db.engine() as c:
        nums = {
            x["order_id"]: inv.number(x["year"], x["n"])
            for x in await many(c, "select order_id, year, n from engine.invoices where order_id = any(%s)", [x["id"] for x in done])
        }
    out = [
        StatementRow(
            id=x["id"],
            at=x["at"].astimezone(inv.BAGHDAD),
            customer=x["customer"] or "",
            goods=x["total"] - x["fee"],
            fee=x["fee"],
            total=x["total"],
            invoice=nums.get(x["id"], ""),
        )
        for x in done
    ]
    if format == "csv":
        f = io.StringIO()
        w = csv.writer(f)
        w.writerow(["رقم الطلب", "الفاتورة", "التاريخ", "الزبون", "البضاعة", "التوصيل", "المجموع"])
        for x in out:
            w.writerow(
                [x.id, x.invoice, f"{x.at:%Y-%m-%d %H:%M}", _cell(inv.clean(x.customer)), inv.plain(x.goods), inv.plain(x.fee), inv.plain(x.total)]
            )
        w.writerow(
            [
                "المجموع",
                "",
                "",
                "",
                *(inv.plain(sum(v, start=inv.Decimal(0))) for v in ([x.goods for x in out], [x.fee for x in out], [x.total for x in out])),
            ]
        )
        async with ctx.db.engine() as c:
            await ctx.audit(c, s.id, shop, "statement.export", f"{since} {until}")
        return Response(
            "\ufeff" + f.getvalue(),
            media_type="text/csv; charset=utf-8",
            headers={"content-disposition": f'attachment; filename="ziru-{since}-{until}.csv"'},
        )
    return Statement(
        shop=shop, since=since, until=until, orders=len(out), canceled=len(rows) - len(done), rows=out,
        goods=sum((x.goods for x in out), start=inv.Decimal(0)), fee=sum((x.fee for x in out), start=inv.Decimal(0)), total=sum((x.total for x in out), start=inv.Decimal(0)),
    )  # fmt: skip


@r.get("/report")
async def report(ctx: Need, s: NeedStaff, days: Annotated[int, Query(ge=1, le=90)] = 14) -> dict[str, Any]:
    """المبيعات والطلبات المفتوحة والمتأخرة. المحل يشوف محله، وصاحب المول الكل."""
    async with ctx.db.acting(s.id, ctx.ip) as c:
        got = await one(c, "select public.report(%s) as r", days)
    assert got is not None  # noqa: S101
    return got["r"]
