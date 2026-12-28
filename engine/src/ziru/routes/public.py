"""صفحة التحقق من الفاتورة، وفحوص حياة السيرفر."""

import hmac
from html import escape
from typing import Annotated, Any

from fastapi import APIRouter, Path, Response
from fastapi.responses import HTMLResponse

from .. import invoice as inv
from ..common import Need
from ..db import one
from ..errors import Fail

r = APIRouter()

PAGE = """<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>{t}</title>
<style>*{{margin:0;box-sizing:border-box}}body{{background:#fff000;color:#0b0b0b;font:400 18px/1.7 "IBM Plex Sans Arabic",Tahoma,sans-serif;min-height:100vh;display:grid;justify-items:center;padding-top:6vh}}main{{background:#fff;width:min(94vw,400px);border-radius:200px 200px 0 0;padding:110px 32px 48px}}h1{{font-size:28px;line-height:1.3;margin-bottom:20px}}dl{{border-top:3px solid}}div{{display:flex;justify-content:space-between;gap:16px;padding:11px 0;border-bottom:1px solid #ccc}}dt{{color:#565656}}dd{{font-weight:700}}</style></head><body><main><h1>{h}</h1>{b}</main></body></html>"""


@r.get("/v/{code}", response_class=HTMLResponse, include_in_schema=False)
async def verify(code: Annotated[str, Path(max_length=60)], ctx: Need) -> HTMLResponse:
    """اللي يمسح الـQR يشوف: المحل والرقم والتاريخ والمجموع. بلا اسم الزبون ولا رقمه."""
    ctx.calm("verify", 60)
    oid, _, mac = code.partition("-")
    row = st = None
    if len(oid) == 8 and oid.isascii() and mac.isascii():
        async with ctx.db.engine() as c:
            row = await one(c, "select order_id, shop_id, year, n, doc, issued_at from engine.invoices where order_id = %s", oid)
            st = await one(c, "select engine.order_status(%s) as s", oid)
    # المقارنة تصير حتى لو الطلب ما موجود، فوقت الجواب ما يكشف شي
    want = inv.stamp(
        ctx.set.invoice_key.get_secret_value().encode(), oid, row["shop_id"] if row else "", row["year"] if row else 0, row["n"] if row else 0
    )
    ok = hmac.compare_digest(want.encode(), mac.encode("ascii", "replace")) and row is not None
    csp = {"content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}
    if not ok or row is None:
        return HTMLResponse(
            PAGE.format(t="الفاتورة ما موجودة", h="الفاتورة ما موجودة", b="<p>الرمز غلط أو الفاتورة مو صادرة من ZIRU MALL.</p>"), 404, csp
        )
    d = row["doc"]
    void = bool(st and st["s"] == "cancel")
    rows = [
        ("المحل", inv.clean(d["shop"]["name"])),
        ("رقم الفاتورة", inv.number(row["year"], row["n"])),
        ("التاريخ", inv.day(row["issued_at"].timestamp() * 1000)),
        ("المجموع", f"{inv.money(d['total'])} د.ع"),
    ]
    body = "<dl>" + "".join(f"<div><dt>{escape(k)}</dt><dd>{escape(v)}</dd></div>" for k, v in rows) + "</dl>"
    h = "الفاتورة ملغاة" if void else "الفاتورة صحيحة"
    return HTMLResponse(PAGE.format(t=h, h=h, b=body), 200, csp)


@r.get("/health", include_in_schema=False)
async def health() -> dict[str, bool]:
    return {"ok": True}


@r.get("/ready", include_in_schema=False)
async def ready(ctx: Need, res: Response) -> dict[str, Any]:
    try:
        async with ctx.db.engine() as c:
            await one(c, "select 1 as x")
    except Exception as e:
        raise Fail("busy") from e
    return {"ok": True, "events": ctx.hub.live.is_set()}
