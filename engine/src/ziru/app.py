"""محرّك ZIRU MALL."""

import asyncio
import contextlib
import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

import httpx
import psycopg
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg_pool import PoolTimeout
from starlette.exceptions import HTTPException

from .auth import Keys
from .db import Db
from .errors import CODES, Fail, from_db
from .events import Hub
from .routes import admin, customer, printing, public, shop
from .security import Guard, Limits, setup_logs
from .settings import Settings

log = logging.getLogger("ziru")


async def _sweep(db: Db) -> None:
    """مرة بالساعة: أوراق الطباعة القديمة تنمسح. قفل واحد حتى لو أكثر من نسخة شغّالة."""
    while True:
        await asyncio.sleep(3600)
        try:
            async with db.engine() as c:
                await c.execute("delete from engine.print_jobs where created_at < now() - interval '14 days' and pg_try_advisory_xact_lock(905)")
        except psycopg.Error, PoolTimeout:
            log.warning("تنظيف الطابور ما مشى")


def create_app(settings: Settings | None = None) -> FastAPI:
    s = settings or Settings()  # pyright: ignore[reportCallIssue]
    db = Db(s.db_url.get_secret_value(), s.db_pool)
    hub = Hub(s.db_url.get_secret_value())
    limits = Limits(s.rate)

    @asynccontextmanager
    async def life(app: FastAPI) -> AsyncGenerator[None]:
        await db.open()
        hub.start()
        sweep = asyncio.create_task(_sweep(db))
        async with httpx.AsyncClient(follow_redirects=False) as http:
            app.state.keys = Keys(s.issuer, http)
            try:
                yield
            finally:
                sweep.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await sweep
                await hub.stop()
                await db.close()

    dev = s.env == "dev"
    app = FastAPI(
        title="ZIRU MALL", version="1", lifespan=life, docs_url="/docs" if dev else None, redoc_url=None, openapi_url="/openapi.json" if dev else None,
        description="محرّك المول: الطلبات والفواتير والطباعة. الدخول بجلسة Supabase نفسها.",
    )  # fmt: skip
    app.state.db, app.state.hub, app.state.settings, app.state.limits = db, hub, s, limits
    for m in (public, customer, shop, printing, admin):
        app.include_router(m.r)

    def reply(f: Fail) -> JSONResponse:
        return JSONResponse({"error": f.code, "message": f.message}, f.status)

    @app.exception_handler(Fail)
    async def _fail(_: Request, e: Fail) -> JSONResponse:
        return reply(e)

    @app.exception_handler(RequestValidationError)
    async def _bad(_: Request, e: RequestValidationError) -> JSONResponse:
        # اسم الحقل بس، بلا القيمة اللي انكتبت
        where = [".".join(str(p) for p in x["loc"] if p != "body") for x in e.errors()][:10]
        return JSONResponse({"error": "bad", "message": CODES["bad"][1], "fields": where}, 422)

    @app.exception_handler(HTTPException)
    async def _http(_: Request, e: HTTPException) -> JSONResponse:
        known = {413: "large", 404: "order", 405: "bad"}
        return JSONResponse(
            {
                "error": known.get(e.status_code, "bad"),
                "message": "المسار ما موجود" if e.status_code == 404 else CODES[known.get(e.status_code, "bad")][1],
            },
            e.status_code,
        )

    @app.exception_handler(psycopg.Error)
    async def _db(_: Request, e: psycopg.Error) -> JSONResponse:
        f = from_db(e)
        if f is None:
            raise e
        return reply(f)

    @app.exception_handler(PoolTimeout)
    async def _pool(_: Request, _e: PoolTimeout) -> JSONResponse:
        return reply(Fail("busy"))

    app.add_middleware(Guard, limits=limits, max_body=s.max_body)
    app.add_middleware(
        CORSMiddleware, allow_origins=list(s.origins), allow_methods=["GET", "POST", "PATCH", "DELETE"],
        allow_headers=["authorization", "content-type", "x-device-key", "if-none-match", "x-request-id"], expose_headers=["etag", "x-request-id"], max_age=600,
    )  # fmt: skip
    return app


def main() -> FastAPI:
    """نقطة تشغيل uvicorn: uvicorn --factory ziru.app:main"""
    setup_logs()
    return create_app()
