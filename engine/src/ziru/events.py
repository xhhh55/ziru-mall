"""الأحداث الفورية: اتصال واحد يسمع القاعدة، ويوزّع على الشاشات والطابعات المفتوحة."""

import asyncio
import contextlib
import json
import logging
from collections import defaultdict
from collections.abc import Generator
from contextlib import contextmanager
from typing import Any

import psycopg

from .errors import Fail

log = logging.getLogger("ziru.events")

type Event = dict[str, Any]


class Hub:
    def __init__(self, url: str, per_topic: int = 8) -> None:
        self._url = url
        self._per = per_topic
        self._subs: defaultdict[str, set[asyncio.Queue[Event | None]]] = defaultdict(set)
        self._task: asyncio.Task[None] | None = None
        self.live = asyncio.Event()

    @contextmanager
    def listen(self, *topics: str) -> Generator[asyncio.Queue[Event | None]]:
        # حد للشاشات المفتوحة لنفس الحساب، حتى ما ينفتح ألف اتصال بحساب واحد
        if any(len(self._subs.get(t, ())) >= self._per for t in topics):
            raise Fail("many")
        q: asyncio.Queue[Event | None] = asyncio.Queue(maxsize=64)
        for t in topics:
            self._subs[t].add(q)
        try:
            yield q
        finally:
            for t in topics:
                self._subs[t].discard(q)
                if not self._subs[t]:
                    del self._subs[t]

    def push(self, topic: str, e: Event) -> None:
        for q in self._subs.get(topic, ()):
            # الشاشة البطيئة تضيع خبر، بس كل خبر يخليها تقرا الطلبات من جديد
            with contextlib.suppress(asyncio.QueueFull):
                q.put_nowait(e)

    def _route(self, payload: str) -> None:
        d = json.loads(payload)
        if d.get("printer"):
            self.push(f"printer:{d['printer']}", {})
            return
        e = {"order": d["order"], "status": d["status"]}
        self.push(f"shop:{d['shop']}", e)
        self.push("owner", e | {"shop": d["shop"]})
        if d.get("user"):
            self.push(f"user:{d['user']}", e)

    async def _run(self) -> None:
        wait = 1.0
        while True:
            try:
                async with await psycopg.AsyncConnection.connect(self._url, autocommit=True, application_name="ziru-events", connect_timeout=10) as c:
                    await c.execute("listen ziru")
                    self.live.set()
                    wait = 1.0
                    async for n in c.notifies():
                        try:
                            self._route(n.payload)
                        except ValueError, KeyError:
                            log.warning("خبر مو مفهوم من القاعدة")
            except (psycopg.Error, OSError) as e:
                log.warning("انقطع خط الأحداث: %s", type(e).__name__)
            self.live.clear()
            await asyncio.sleep(wait)
            wait = min(wait * 2, 30)

    def start(self) -> None:
        self._task = asyncio.create_task(self._run(), name="ziru-events")

    async def stop(self) -> None:
        for qs in list(self._subs.values()):
            for q in list(qs):
                while q.full():
                    q.get_nowait()
                q.put_nowait(None)
        if self._task:
            self._task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._task
