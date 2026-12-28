"""الاتصال بالقاعدة. كل عملية لمستخدم تمشي بدوره هو، فقواعد RLS تقرر، مو الكود."""

import json
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from decimal import Decimal
from typing import Any

from psycopg import AsyncConnection
from psycopg.rows import DictRow, dict_row
from psycopg.types.json import set_json_loads
from psycopg_pool import AsyncConnectionPool

type Conn = AsyncConnection[DictRow]
type Row = dict[str, Any]


def _loads(s: str | bytes) -> Any:
    # الفلوس والكميات Decimal، بلا كسور عشرية تضيع
    return json.loads(s, parse_float=Decimal)


async def _configure(c: Conn) -> None:
    set_json_loads(_loads, c)


class Db:
    def __init__(self, url: str, size: int) -> None:
        self.url = url
        self.pool: AsyncConnectionPool[Conn] = AsyncConnectionPool(
            url,
            min_size=1,
            max_size=size,
            open=False,
            timeout=5,
            max_idle=300,
            configure=_configure,
            kwargs={"row_factory": dict_row, "application_name": "ziru-engine"},
        )

    async def open(self) -> None:
        await self.pool.open(wait=True, timeout=15)

    async def close(self) -> None:
        await self.pool.close()

    @asynccontextmanager
    async def engine(self) -> AsyncGenerator[Conn]:
        """بدور المحرّك: الفواتير والطباعة والتدقيق بس. ما يشوف جداول الموقع."""
        async with self.pool.connection() as c, c.transaction():
            yield c

    @asynccontextmanager
    async def acting(self, user: str | None, ip: str) -> AsyncGenerator[Conn]:
        """بدور الزبون أو المحل نفسه. الدور والهوية يخلصون ويا العملية."""
        role = "authenticated" if user else "anon"
        claims = json.dumps({"sub": user, "role": role} if user else {"role": role})
        async with self.pool.connection() as c, c.transaction():
            await c.execute(
                "select set_config('role', %s, true), set_config('request.jwt.claims', %s, true), set_config('request.headers', %s, true)",
                (role, claims, json.dumps({"cf-connecting-ip": ip})),
            )
            yield c


async def one(c: Conn, q: Any, *a: object) -> Row | None:
    return await (await c.execute(q, a)).fetchone()


async def many(c: Conn, q: Any, *a: object) -> list[Row]:
    return await (await c.execute(q, a)).fetchall()
