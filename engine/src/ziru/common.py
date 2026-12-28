"""أشياء مشتركة بين المسارات."""

import re
from collections.abc import Callable
from typing import Annotated, Any

import anyio
from fastapi import Depends, Path, Request, Response

from . import invoice as inv
from .auth import ip_of
from .db import Conn, Db, Row, one
from .errors import Fail
from .events import Hub
from .models import Err
from .security import Limits
from .settings import Settings

#: PDFium ما يشتغل بأكثر من خيط بنفس الوقت
_raster_lock = anyio.CapacityLimiter(1)
_draw_lock = anyio.CapacityLimiter(4)

ERRS: dict[int | str, dict[str, Any]] = {k: {"model": Err} for k in (401, 403, 404, 409, 422, 429)}
Oid = Annotated[str, Path(pattern=r"^[A-Z0-9]{8}$")]


class Ctx:
    """كل اللي يحتاجه المسار: القاعدة، الأحداث، الإعدادات، وشبكة الطلب."""

    def __init__(self, req: Request) -> None:
        s = req.app.state
        self.req = req
        self.db: Db = s.db
        self.hub: Hub = s.hub
        self.set: Settings = s.settings
        self.limits: Limits = s.limits
        self.ip = ip_of(req)
        self.rid: str = getattr(req.state, "rid", "")

    def calm(self, what: str, per_min: int, who: str | None = None) -> None:
        if not self.limits.take(f"{what}|{who or self.ip}", per=per_min):
            raise Fail("many")

    async def audit(self, c: Conn, actor: str | None, shop: str | None, action: str, ref: str = "") -> None:
        await c.execute(
            "insert into engine.audit(actor, shop_id, action, ref, req) values (%s, %s, %s, %s, %s)", (actor, shop, action, ref[:80], self.rid[:40])
        )


Need = Annotated[Ctx, Depends(Ctx)]


def order_of(r: Row) -> dict[str, Any]:
    return {
        **r["data"],
        "id": r["id"],
        "shopId": r["shop_id"],
        "status": r["status"],
        "hist": r["hist"],
        "created": int(r["created_at"].timestamp() * 1000),
    }


async def shop_order(c: Conn, oid: str, shop: str) -> dict[str, Any]:
    r = await one(c, "select id, shop_id, status, hist, data, created_at from public.orders where id = %s and shop_id = %s", oid, shop)
    if r is None:
        raise Fail("order")
    return order_of(r)


def link_for(s: Settings, row: Row) -> str:
    key = s.invoice_key.get_secret_value().encode()
    return f"{s.public_url}/v/{row['order_id']}-{inv.stamp(key, row['order_id'], row['shop_id'], row['year'], row['n'])}"


async def issue(ctx: Ctx, oid: str, actor: str | None) -> Row:
    """يصدر الفاتورة مرة وحدة، وبعدها يرجّع نفسها. الصلاحية تنفحص قبلها."""
    async with ctx.db.engine() as c:
        old = await one(c, "select order_id, shop_id, year, n, doc from engine.invoices where order_id = %s", oid)
        if old:
            return old
        r = await one(c, "select order_id, shop_id, year, n, doc from engine.issue_invoice(%s, %s)", oid, actor)
        assert r is not None  # noqa: S101
        await ctx.audit(c, actor, r["shop_id"], "invoice.issue", f"{oid} {inv.number(r['year'], r['n'])}")
        return r


async def invoice_pdf(ctx: Ctx, row: Row, paper: str, void: bool) -> bytes:
    title, link, doc = f"فاتورة {inv.number(row['year'], row['n'])}", link_for(ctx.set, row), inv.Doc.model_validate(row["doc"])
    if paper == "a4":
        return await anyio.to_thread.run_sync(lambda: inv.a4(doc, title=title, link=link, void=void), limiter=_draw_lock)
    return await anyio.to_thread.run_sync(lambda: inv.strip(doc, int(paper), "invoice", title=title, link=link, void=void), limiter=_draw_lock)


async def to_dots(draw: Callable[[], bytes], paper: int) -> bytes:
    """من ورقة PDF لأوامر الطابعة الحرارية، بخيط ثاني حتى باقي الطلبات ما توگف."""
    pdf = await anyio.to_thread.run_sync(draw, limiter=_draw_lock)
    return await anyio.to_thread.run_sync(lambda: inv.escpos(inv.raster(pdf, paper)), limiter=_raster_lock)


def pdf_response(b: bytes, name: str) -> Response:
    safe = re.sub(r"[^A-Za-z0-9_-]", "-", name)
    return Response(b, media_type="application/pdf", headers={"content-disposition": f'inline; filename="{safe}.pdf"'})
