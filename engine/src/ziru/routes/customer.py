"""الزبون: الكتالوج، الطلب من كم محل بضغطة وحدة، طلباته، وفاتورته."""

import json
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Header, Query, Response, status
from fastapi.responses import StreamingResponse

from ..auth import DeviceKey, MaybeUser, NeedUser, User, digest
from ..common import ERRS, Ctx, Need, Oid, invoice_pdf, issue, pdf_response
from ..db import many, one
from ..errors import Fail
from ..models import Checkout, Order, Orders, Review
from ..stream import sse

r = APIRouter(prefix="/v1", tags=["الزبون"], responses=ERRS)


class _Cache:
    v = 0
    body = b""


@r.get("/catalog", responses={304: {}})
async def catalog(ctx: Need, if_none_match: Annotated[str | None, Header()] = None) -> Response:
    """كل المحلات والمنتجات. إذا ما تغيّر شي يرجع 304 بلا بيانات."""
    async with ctx.db.acting(None, ctx.ip) as c:
        got = await one(c, "select x->>'v' as v, case when x ? 'shops' then x::text end as t from public.catalog(%s) x", _Cache.v)
    assert got is not None  # noqa: S101
    v = int(got["v"])
    if got["t"] is not None:
        _Cache.v, _Cache.body = v, got["t"].encode()
    tag = f'W/"{v}"'
    head = {"etag": tag, "cache-control": "public, max-age=15, must-revalidate"}
    if if_none_match and tag in (t.strip() for t in if_none_match.split(",")):
        return Response(status_code=304, headers=head)
    return Response(_Cache.body, media_type="application/json", headers=head)


@r.post("/checkout", status_code=status.HTTP_201_CREATED)
async def checkout(b: Checkout, ctx: Need, u: MaybeUser, key: DeviceKey = None) -> Orders:
    """طلب من محل أو أكثر بعملية وحدة: لو محل واحد خلصت بضاعته، ولا طلب ينكتب.
    الأسعار والمخزون تتأكد منهم القاعدة. إعادة نفس الطلب بنفس الأرقام ما تكرره."""
    if key is None:
        raise Fail("bad")
    ctx.calm("checkout", ctx.set.checkout_rate)
    ctx.calm("checkout-device", 10, digest(key))
    out: list[dict[str, Any]] = []
    async with ctx.db.acting(u.id if u else None, ctx.ip) as c:
        # ترتيب ثابت بين المحلات، حتى طلبين بنفس اللحظة ما يقفلون بعض
        for o in sorted(b.orders, key=lambda x: x.shop):
            cust = b.cust.model_dump() | ({"note": o.note} if o.note else {})
            body = {"id": o.id, "shopId": o.shop, "cust": cust, "items": [{"i": x.i, "p": x.p, "q": float(x.q), "r": x.r} for x in o.items]}
            got = await one(c, "select public.place_order(%s::jsonb, %s) as o", json.dumps(body), key)
            assert got is not None  # noqa: S101
            out.append(got["o"])
    return Orders(orders=[Order.model_validate(x) for x in out])


async def _mine(ctx: Ctx, u: User | None, key: str | None, oid: str | None = None) -> list[dict[str, Any]]:
    if u is None and key is None:
        raise Fail("auth")
    async with ctx.db.acting(u.id if u else None, ctx.ip) as c:
        rows = await many(
            c, "select x as o from jsonb_array_elements(public.my_orders(%s)) x where %s::text is null or x->>'id' = %s", key or "", oid, oid
        )
    return [x["o"] for x in rows]


@r.get("/orders")
async def orders(ctx: Need, u: MaybeUser, key: DeviceKey = None) -> Orders:
    return Orders(orders=[Order.model_validate(x) for x in await _mine(ctx, u, key)])


@r.post("/orders/{oid}/cancel")
async def cancel(oid: Oid, ctx: Need, u: MaybeUser, key: DeviceKey = None) -> Order:
    if u is None and key is None:
        raise Fail("auth")
    async with ctx.db.acting(u.id if u else None, ctx.ip) as c:
        got = await one(c, "select public.cancel_order(%s, %s) as o", oid, key or "")
    assert got is not None  # noqa: S101
    return Order.model_validate(got["o"])


@r.post("/orders/{oid}/reviews", status_code=status.HTTP_204_NO_CONTENT)
async def review(oid: Oid, b: Review, ctx: Need, u: MaybeUser, key: DeviceKey = None) -> None:
    if u is None and key is None:
        raise Fail("auth")
    async with ctx.db.acting(u.id if u else None, ctx.ip) as c:
        await c.execute("select public.add_review(%s, %s, %s, %s, %s)", (oid, b.item, b.stars, b.text, key or ""))


@r.get("/orders/{oid}/invoice.pdf", response_class=Response, responses={200: {"content": {"application/pdf": {}}}})
async def my_invoice(
    oid: Oid, ctx: Need, u: MaybeUser, key: DeviceKey = None, paper: Annotated[Literal["a4", "80", "58"], Query()] = "a4"
) -> Response:
    ctx.calm("pdf", 30)
    got = await _mine(ctx, u, key, oid)
    if not got:
        raise Fail("order")
    row = await issue(ctx, oid, u.id if u else None)
    return pdf_response(await invoice_pdf(ctx, row, paper, got[0]["status"] == "cancel"), f"ZIRU-{row['year']}-{row['n']:06d}")


@r.get("/events", response_class=StreamingResponse)
async def events(ctx: Need, u: NeedUser) -> StreamingResponse:
    """يوصل خبر أول ما يغيّر المحل حالة الطلب."""
    return sse(ctx.req, ctx.hub, (f"user:{u.id}",), u.exp)
