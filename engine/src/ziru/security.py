"""طبقة الحماية قبل ما يوصل الطلب للكود: حجم، سرعة، ترويسات، وسجل بلا بيانات زبائن."""

import json
import logging
import re
import secrets
import time
from collections import OrderedDict
from typing import Any, Final

from starlette.datastructures import Headers, MutableHeaders
from starlette.exceptions import HTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from .errors import CODES

log = logging.getLogger("ziru.access")

HEAD: Final = {
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "no-referrer",
    "cross-origin-resource-policy": "same-site",
    "permissions-policy": "camera=(), geolocation=(), microphone=()",
    "strict-transport-security": "max-age=63072000; includeSubDomains",
}
CSP: Final = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
RID: Final = re.compile(r"^[A-Za-z0-9_-]{8,40}$")


class Limits:
    """دلو لكل شبكة: ينمتلي بمرور الوقت. الذاكرة محدودة مهما زادت الشبكات."""

    def __init__(self, per_min: int, cap: int = 50_000) -> None:
        self.per = per_min
        self._cap = cap
        self._b: OrderedDict[str, tuple[float, float]] = OrderedDict()

    def take(self, key: str, cost: float = 1, per: int | None = None) -> bool:
        lim = float(per or self.per)
        now = time.monotonic()
        left, at = self._b.pop(key, (lim, now))
        left = min(lim, left + (now - at) * lim / 60)
        ok = left >= cost
        self._b[key] = (left - cost if ok else left, now)
        if len(self._b) > self._cap:
            self._b.popitem(last=False)
        return ok

    def punish(self, ip: str) -> None:
        # رمز طابعة غلط: يحسب بثلاثين طلب، فالتخمين يوگف بسرعة
        left, at = self._b.pop(ip, (float(self.per), time.monotonic()))
        self._b[ip] = (max(0.0, left - 30), at)


class Guard:
    def __init__(self, app: ASGIApp, limits: Limits, max_body: int) -> None:
        self.app = app
        self.limits = limits
        self.max = max_body

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            if scope["type"] == "lifespan":
                await self.app(scope, receive, send)
            return
        h = Headers(scope=scope)
        got = h.get("x-request-id", "")
        rid = got if RID.match(got) else secrets.token_urlsafe(12)
        scope.setdefault("state", {})["rid"] = rid
        t0 = time.monotonic()
        seen: dict[str, Any] = {"status": 0, "read": 0}

        async def out(m: Message) -> None:
            if m["type"] == "http.response.start":
                seen["status"] = m["status"]
                o = MutableHeaders(scope=m)
                for k, v in HEAD.items():
                    o.setdefault(k, v)
                o.setdefault("content-security-policy", CSP)
                o.setdefault("cache-control", "no-store")
                o["x-request-id"] = rid
            await send(m)

        async def body() -> Message:
            m = await receive()
            if m["type"] == "http.request":
                seen["read"] += len(m.get("body", b""))
                if seen["read"] > self.max:
                    raise HTTPException(413)
            return m

        try:
            ip = scope["client"][0] if scope.get("client") else ""
            if scope["path"] not in ("/health", "/ready") and not self.limits.take(ip):
                await _refuse(out, "many", {"retry-after": "30"})
            elif (h.get("content-length") or "0").isdigit() and int(h.get("content-length") or "0") > self.max:
                await _refuse(out, "large")
            else:
                await self.app(scope, body, out)
        except Exception:
            log.exception("خطأ غير متوقع", extra={"f": {"req": rid}})
            if not seen["status"]:
                await _refuse(out, "server")
        finally:
            r = scope.get("route")
            # قالب المسار بس: الأرقام والرموز اللي بالرابط ما تنكتب بالسجل
            path = getattr(r, "path", "-")
            if path not in ("/health", "/ready"):
                log.info(
                    "",
                    extra={
                        "f": {"req": rid, "m": scope["method"], "path": path, "status": seen["status"], "ms": round((time.monotonic() - t0) * 1000)}
                    },
                )


async def _refuse(send: Send, code: str, extra: dict[str, str] | None = None) -> None:
    status, msg = CODES[code]
    b = json.dumps({"error": code, "message": msg}, ensure_ascii=False).encode()
    head = {"content-type": "application/json; charset=utf-8", "content-length": str(len(b)), **(extra or {})}
    await send({"type": "http.response.start", "status": status, "headers": [(k.encode(), v.encode()) for k, v in head.items()]})
    await send({"type": "http.response.body", "body": b})


class JsonLog(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        d: dict[str, Any] = {"t": self.formatTime(record, "%Y-%m-%dT%H:%M:%S%z"), "l": record.levelname, "n": record.name}
        if msg := record.getMessage():
            d["msg"] = msg
        d |= getattr(record, "f", {})
        if record.exc_info and record.exc_info[0]:
            # نوع الخطأ ومكانه بس: نص الخطأ من القاعدة ممكن يحمل بيانات زبون
            tb = record.exc_info[2]
            while tb and tb.tb_next:
                tb = tb.tb_next
            d["err"] = record.exc_info[0].__name__
            if tb:
                d["at"] = f"{tb.tb_frame.f_code.co_filename.rsplit('/', 1)[-1]}:{tb.tb_lineno}"
        return json.dumps(d, ensure_ascii=False)


def setup_logs() -> None:
    h = logging.StreamHandler()
    h.setFormatter(JsonLog())
    root = logging.getLogger()
    root.handlers = [h]
    root.setLevel(logging.INFO)
    for n in ("uvicorn", "uvicorn.error"):
        logging.getLogger(n).handlers = []
        logging.getLogger(n).propagate = True
    logging.getLogger("uvicorn.access").disabled = True
    logging.getLogger("httpx").setLevel(logging.WARNING)
