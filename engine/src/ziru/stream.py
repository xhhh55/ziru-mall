"""خط مفتوح (SSE) يوصل الأخبار للشاشة أول ما تصير."""

import asyncio
import json
import time
from collections.abc import AsyncIterator

from fastapi import Request
from fastapi.responses import StreamingResponse

from .events import Hub


def sse(req: Request, hub: Hub, topics: tuple[str, ...], exp: float) -> StreamingResponse:
    # الاشتراك ينفتح قبل ما يبدي الجواب، فالزيادة عن الحد ترجع 429 مو خط ميت
    cm = hub.listen(*topics)
    q = cm.__enter__()

    async def run() -> AsyncIterator[bytes]:
        try:
            yield b": ziru\nretry: 3000\n\n"
            while (left := exp - time.time()) > 0:
                try:
                    e = await asyncio.wait_for(q.get(), min(20, left))
                except TimeoutError:
                    if await req.is_disconnected():
                        return
                    yield b": .\n\n"
                    continue
                if e is None:
                    return
                yield f"event: order\ndata: {json.dumps(e)}\n\n".encode()
            # الجلسة خلصت: الشاشة تجدد دخولها وترجع
            yield b"event: expired\ndata: {}\n\n"
        finally:
            cm.__exit__(None, None, None)

    return StreamingResponse(run(), media_type="text/event-stream", headers={"cache-control": "no-store", "x-accel-buffering": "no"})
