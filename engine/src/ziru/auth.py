"""التأكد من هوية المستخدم. جلسات الدخول تصدرها Supabase بمفتاح ES256، والمحرّك يتأكد بالمفتاح العام."""

import asyncio
import hashlib
import time
from dataclasses import dataclass
from typing import Annotated, Any, Final
from uuid import UUID

import httpx
import jwt
from fastapi import Depends, Header, Query, Request

from .db import Db, one
from .errors import Fail

ALGS: Final = ["ES256", "RS256"]


class Keys:
    """مفاتيح Supabase العامة: تنحفظ 10 دقايق، ومفتاح مجهول ما يخلينا نضرب خادمهم بلا حد."""

    def __init__(self, issuer: str, http: httpx.AsyncClient) -> None:
        self.issuer = issuer
        self._http = http
        self._keys: dict[str, jwt.PyJWK] = {}
        self._at = float("-inf")
        self._tried = float("-inf")
        self._lock = asyncio.Lock()

    async def _load(self) -> None:
        self._tried = time.monotonic()
        r = await self._http.get(f"{self.issuer}/.well-known/jwks.json", timeout=5)
        r.raise_for_status()
        got = jwt.PyJWKSet.from_dict(r.json())
        self._keys = {k.key_id: k for k in got.keys if k.key_id and k.algorithm_name in ALGS}
        self._at = time.monotonic()

    async def get(self, kid: str) -> jwt.PyJWK:
        now = time.monotonic()
        if (kid not in self._keys or now - self._at > 600) and now - self._tried > 20:
            async with self._lock:
                if time.monotonic() - self._tried > 20:
                    try:
                        await self._load()
                    except (httpx.HTTPError, jwt.PyJWTError, ValueError) as e:
                        # خادم الدخول واگع: المفاتيح المحفوظة تبقى صالحة ليوم
                        if kid not in self._keys or now - self._at > 86400:
                            raise Fail("busy") from e
        k = self._keys.get(kid)
        if k is None:
            raise Fail("auth")
        return k

    async def read(self, token: str) -> dict[str, Any]:
        try:
            head = jwt.get_unverified_header(token)
            kid = head.get("kid")
            if head.get("alg") not in ALGS or not isinstance(kid, str):
                raise Fail("auth")
            k = await self.get(kid)
            # الخوارزمية من المفتاح نفسه، مو من الرمز
            return jwt.decode(
                token,
                k.key,
                algorithms=[k.algorithm_name],
                audience="authenticated",
                issuer=self.issuer,
                leeway=10,
                options={"require": ["exp", "sub", "iss", "aud"]},
            )
        except jwt.PyJWTError as e:
            raise Fail("auth") from e


@dataclass(frozen=True, slots=True)
class User:
    id: str
    exp: float
    sid: str | None
    aal: str


@dataclass(frozen=True, slots=True)
class Staff:
    id: str
    exp: float
    sid: str | None
    aal: str
    owner: bool
    shop: str | None


@dataclass(frozen=True, slots=True)
class Printer:
    id: UUID
    shop: str
    paper: int


def ip_of(req: Request) -> str:
    # uvicorn يقبل X-Forwarded-For من الوكيل المعروف بس، فهذا العنوان موثوق
    return req.client.host if req.client else ""


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _bearer(v: str | None, kind: str) -> str | None:
    if not v:
        return None
    a, _, b = v.partition(" ")
    return b.strip() if a.lower() == kind and 16 < len(b) < 4096 else None


async def maybe_user(req: Request, authorization: Annotated[str | None, Header()] = None) -> User | None:
    if authorization is None:
        return None
    t = _bearer(authorization, "bearer")
    if t is None:
        raise Fail("auth")
    keys: Keys = req.app.state.keys
    c = await keys.read(t)
    try:
        uid = str(UUID(str(c["sub"])))
        sid = str(UUID(str(c["session_id"]))) if c.get("session_id") else None
    except ValueError as e:
        raise Fail("auth") from e
    if c.get("role") != "authenticated":
        raise Fail("auth")
    return User(uid, float(c["exp"]), sid, "aal2" if c.get("aal") == "aal2" else "aal1")


MaybeUser = Annotated[User | None, Depends(maybe_user)]


async def need_user(u: MaybeUser) -> User:
    if u is None:
        raise Fail("auth")
    return u


NeedUser = Annotated[User, Depends(need_user)]


async def need_staff(req: Request, u: NeedUser) -> Staff:
    db: Db = req.app.state.db
    # القاعدة تخفي العضوية إذا الجلسة مطرودة أو ناقصة الخطوة الثانية
    async with db.acting(u, ip_of(req)) as c:
        m = await one(c, "select role, shop_id from public.members where user_id = %s", u.id)
    if m is None:
        raise Fail("denied")
    return Staff(u.id, u.exp, u.sid, u.aal, m["role"] == "owner", m["shop_id"])


NeedStaff = Annotated[Staff, Depends(need_staff)]


async def need_owner(s: NeedStaff) -> Staff:
    if not s.owner:
        raise Fail("denied")
    return s


NeedOwner = Annotated[Staff, Depends(need_owner)]

ShopQuery = Annotated[str | None, Query(alias="shop", pattern=r"^[A-Za-z0-9_-]{1,40}$", description="لصاحب المول بس. المحل يشتغل على محله وحده")]


async def shop_of(s: NeedStaff, shop: ShopQuery = None) -> str:
    """المحل اللي ينشتغل عليه: صاحب المول يختاره، وصاحب المحل محله بس."""
    if s.owner:
        if shop is None:
            raise Fail("shop")
        return shop
    if s.shop is None or (shop is not None and shop != s.shop):
        raise Fail("denied")
    return s.shop


ShopId = Annotated[str, Depends(shop_of)]


async def need_printer(req: Request, authorization: Annotated[str | None, Header()] = None) -> Printer:
    t = _bearer(authorization, "printer")
    if t is None:
        raise Fail("auth")
    db: Db = req.app.state.db
    async with db.engine() as c:
        r = await one(c, "update engine.printers set seen_at = now() where token_hash = %s returning id, shop_id, paper", digest(t))
    if r is None:
        req.app.state.limits.punish(ip_of(req))
        raise Fail("auth")
    return Printer(r["id"], r["shop_id"], r["paper"])


NeedPrinter = Annotated[Printer, Depends(need_printer)]


def _key(
    x_device_key: Annotated[str | None, Header(min_length=32, max_length=200, description="رمز جهاز الزبون بلا حساب، نفس tsh_key بالموقع")] = None,
) -> str | None:
    return x_device_key


DeviceKey = Annotated[str | None, Depends(_key)]
