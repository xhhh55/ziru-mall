"""صاحب المول بس."""

from typing import Annotated

from fastapi import APIRouter, Query
from fastapi.responses import StreamingResponse

from ..auth import NeedOwner
from ..common import ERRS, Need
from ..db import many
from ..models import Audit, AuditRow
from ..stream import sse

r = APIRouter(prefix="/v1/admin", tags=["إدارة المول"], responses=ERRS)


@r.get("/audit")
async def audit(
    ctx: Need, _o: NeedOwner, shop: Annotated[str | None, Query(max_length=40)] = None, before: Annotated[int | None, Query(ge=1)] = None
) -> Audit:
    """سجل التدقيق: منو سوى شنو ومتى. ما ينمسح ولا ينعدل."""
    async with ctx.db.engine() as c:
        rows = await many(
            c,
            "select id, at, actor, shop_id, action, ref, req from engine.audit where (%s::text is null or shop_id = %s) and (%s::bigint is null or id < %s) order by id desc limit 101",
            shop, shop, before, before,
        )  # fmt: skip
    return Audit(rows=[AuditRow.model_validate(x) for x in rows[:100]], next=rows[99]["id"] if len(rows) > 100 else None)


@r.get("/events", response_class=StreamingResponse)
async def events(ctx: Need, o: NeedOwner) -> StreamingResponse:
    return sse(ctx.req, ctx.hub, ("owner",), o.exp)
