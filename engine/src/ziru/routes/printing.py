"""برنامج الطباعة بالمحل: ياخذ الورقة الجاي دورها، يطبعها، ويجاوب."""

import asyncio
import time
from typing import Annotated, Any

from fastapi import APIRouter, Path, Query, Response, status

from .. import invoice as inv
from ..auth import NeedPrinter, Printer
from ..common import ERRS, Ctx, Need, issue, link_for, to_dots
from ..db import Row, one
from ..errors import Fail
from ..models import JobResult

r = APIRouter(prefix="/v1/print", tags=["الطابعة"], responses=ERRS)


async def _doc(ctx: Ctx, p: Printer, j: Row) -> bytes:
    if j["kind"] == "test":
        async with ctx.db.engine() as c:
            row = await one(c, "select name from engine.printers where id = %s", p.id)
        name = str(row["name"]) if row else ""
        return await to_dots(lambda: inv.trial(name, p.paper), p.paper)
    async with ctx.db.engine() as c:
        got = await one(c, "select engine.job_doc(%s, %s) as d", j["id"], p.id)
    d: dict[str, Any] | None = got["d"] if got else None
    if d is None:
        raise Fail("order")
    if d["status"] == "cancel":
        raise Fail("late")
    if j["kind"] == "ticket":
        doc = inv.Doc.model_validate(d)
        return await to_dots(lambda: inv.strip(doc, p.paper, "ticket", title="طلب جديد"), p.paper)
    row = await issue(ctx, j["order_id"], None)
    paid, title, link = inv.Doc.model_validate(row["doc"]), f"فاتورة {inv.number(row['year'], row['n'])}", link_for(ctx.set, row)
    return await to_dots(lambda: inv.strip(paid, p.paper, "invoice", title=title, link=link), p.paper)


async def _next(ctx: Ctx, p: Printer) -> Response | None:
    while True:
        async with ctx.db.engine() as c:
            j = await one(c, "select id, order_id, kind, lease, tries from engine.next_job(%s)", p.id)
        if j is None or j["id"] is None:
            return None
        try:
            body = await _doc(ctx, p, j)
        except Fail as e:
            # الطلب انلغى قبل ما ينطبع: ما نعطّل اللي وراه
            async with ctx.db.engine() as c:
                await c.execute(
                    "update engine.print_jobs set state = 'fail', error = %s, done_at = now() where id = %s",
                    ("الطلب انلغى" if e.code == "late" else e.message, j["id"]),
                )
            continue
        return Response(
            body,
            media_type="application/vnd.ziru.escpos",
            headers={"x-job-id": str(j["id"]), "x-job-lease": str(j["lease"]), "x-job-kind": j["kind"]},
        )


@r.get("/next", response_class=Response, responses={200: {"content": {"application/vnd.ziru.escpos": {}}}, 204: {"description": "ماكو شي"}})
async def next_job(ctx: Need, p: NeedPrinter, wait: Annotated[int, Query(ge=0, le=50, description="كم ثانية ينتظر إذا ماكو ورقة")] = 25) -> Response:
    end = time.monotonic() + wait
    # يسمع أول وبعدين يسأل، حتى ورقة تنضاف بينهم ما تضيع
    with ctx.hub.listen(f"printer:{p.id}") as q:
        while True:
            got = await _next(ctx, p)
            if got:
                return got
            left = end - time.monotonic()
            if left <= 0:
                return Response(status_code=status.HTTP_204_NO_CONTENT)
            try:
                # يرجع يسأل كل 10 ثواني حتى لو انقطع خط الأحداث
                if await asyncio.wait_for(q.get(), min(left, 10)) is None:
                    return Response(status_code=status.HTTP_204_NO_CONTENT)
            except TimeoutError:
                pass


@r.post("/{job}", status_code=status.HTTP_204_NO_CONTENT)
async def finish(job: Annotated[int, Path(ge=1)], b: JobResult, ctx: Need, p: NeedPrinter) -> None:
    """الجواب مربوط بنفس المحاولة: جواب متأخر من محاولة قديمة ما يغيّر شي."""
    async with ctx.db.engine() as c:
        got = await one(
            c,
            """update engine.print_jobs set state = case when %s then 'done' when tries >= 5 then 'fail' else 'wait' end, error = %s, done_at = case when %s or tries >= 5 then now() end, lease = null, lease_until = null
               where id = %s and printer_id = %s and lease = %s and state = 'sent' returning id""",
            b.ok, "" if b.ok else inv.clean(b.error), b.ok, job, p.id, b.lease,
        )  # fmt: skip
    if got is None:
        raise Fail("lease")
