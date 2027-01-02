"""الفحوص تمشي على Postgres حقيقي وسيرفر حقيقي. ما تلمس أي قاعدة حية."""

import hashlib
import json
import os
import secrets
import shutil
import socket
import subprocess
import tempfile
import threading
import time
import uuid
from collections.abc import Iterator
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

import httpx
import jwt
import psycopg
import pytest
import uvicorn
from cryptography.hazmat.primitives.asymmetric import ec
from psycopg.rows import dict_row

from ziru.__main__ import config
from ziru.app import create_app
from ziru.security import Limits
from ziru.settings import Settings

ROOT = Path(__file__).parents[2]
KID = "test-key"
KEY = ec.generate_private_key(ec.SECP256R1())
DEVICE = "d" * 64


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture(scope="session")
def pg() -> Iterator[str]:
    """ZIRU_TEST_DB: خادم فاضي بصلاحية مدير (CI). بلاها ينفتح خادم مؤقت وينمسح."""
    if url := os.environ.get("ZIRU_TEST_DB"):
        yield url
        return
    bins = Path(shutil.which("pg_ctl") or sorted(Path("/usr/lib/postgresql").glob("*/bin/pg_ctl"))[-1]).parent
    d = Path(tempfile.mkdtemp(prefix="ziru-pg-"))
    port = free_port()
    as_pg = ["runuser", "-u", "postgres", "--"] if os.getuid() == 0 else []
    if as_pg:
        shutil.chown(d, "postgres")
    run = lambda *a: subprocess.run([*as_pg, *a], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)  # noqa: E731
    run(str(bins / "initdb"), "-D", str(d / "data"), "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C.UTF-8")
    run(str(bins / "pg_ctl"), "-D", str(d / "data"), "-o", f"-p {port} -k {d} -c wal_level=logical -c fsync=off", "-l", str(d / "log"), "-w", "start")
    try:
        yield f"postgresql://postgres@127.0.0.1:{port}/postgres"
    finally:
        run(str(bins / "pg_ctl"), "-D", str(d / "data"), "-m", "immediate", "stop")
        shutil.rmtree(d, ignore_errors=True)


SEED = """
insert into auth.users(id, email) values ('00000000-0000-0000-0000-0000000000a1','owner@x.test'),('00000000-0000-0000-0000-0000000000b1','v1@x.test'),('00000000-0000-0000-0000-0000000000b2','v2@x.test'),
  ('00000000-0000-0000-0000-0000000000c1','c1@x.test'),('00000000-0000-0000-0000-0000000000c2','c2@x.test');
insert into public.shops(id, name, area, phone, hours, fee) select 's'||n, nm, 'الكرادة', '0770 123 4567', '9 - 9', fee
  from (values (1,'بيت الكاشي',5000),(2,'أصباغ النخبة',3000),(3,'محل ثالث',0)) t(n,nm,fee);
insert into public.products(id, shop_id, pos, name, dept, price, unit, stock, img) select t.*, 'porc_beige' from (values
  ('s1p1','s1',1,'سيراميك جدران 30×60','tiles',9000,'م²',null),('s1p2','s1',2,'لاصق كاشي','tiles',8750,'كيس',10),('s1p3','s1',3,'قطعة أخيرة','tiles',1000,'قطعة',5),
  ('s2p1','s2',1,'صبغ بلاستك مطفي','paint',5000,'لتر',100),('s2p2','s2',2,'فرشة','paint',2500,'قطعة',0),('s3p1','s3',1,'مادة','tiles',100,'قطعة',null)) t;
insert into public.members values ('00000000-0000-0000-0000-0000000000a1','owner',null,'owner@x.test'),('00000000-0000-0000-0000-0000000000b1','vendor','s1','v1@x.test'),('00000000-0000-0000-0000-0000000000b2','vendor','s2','v2@x.test');
insert into public.customers(user_id, phone) values ('00000000-0000-0000-0000-0000000000c1','07701110001'),('00000000-0000-0000-0000-0000000000c2','07701110002');
"""


@pytest.fixture(scope="session")
def migrated(pg: str) -> str:
    with psycopg.connect(pg, autocommit=True) as c:
        c.execute((ROOT / "engine/tests/boot.sql").read_text())  # type: ignore[arg-type]
        for f in sorted((ROOT / "db").glob("0*.sql")):
            with c.transaction():
                c.execute(f.read_text())  # type: ignore[arg-type]
        c.execute("alter role ziru_engine login password 'test'")
        c.execute(SEED)
    return pg


def sid(user: str) -> str:
    """القاعدة بالفحص تفتح جلسة لكل حساب جديد، ورقمها من رقمه"""
    return str(uuid.UUID(hashlib.md5(user.encode()).hexdigest()))


def claims(user: str | None, **over: Any) -> dict[str, Any]:
    return {"sub": user, "session_id": sid(user), "aal": "aal1"} | over if user else {}


class _Jwks(BaseHTTPRequestHandler):
    hits = 0

    def do_GET(self) -> None:
        type(self).hits += 1
        n = KEY.public_key().public_numbers()
        b64 = lambda v: jwt.utils.base64url_encode(v.to_bytes(32, "big")).decode()  # noqa: E731
        body = json.dumps({"keys": [{"kty": "EC", "crv": "P-256", "alg": "ES256", "use": "sig", "kid": KID, "x": b64(n.x), "y": b64(n.y)}]}).encode()
        self.send_response(200)
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_: Any) -> None:
        pass


OWNER, V1, V2, C1, C2 = (f"00000000-0000-0000-0000-0000000000{x}" for x in ("a1", "b1", "b2", "c1", "c2"))


@dataclass
class World:
    url: str
    issuer: str
    pg: str
    jwks: type[_Jwks]
    limits: Limits
    http: httpx.Client = field(init=False)

    def __post_init__(self) -> None:
        self.http = httpx.Client(base_url=self.url, timeout=15)

    def token(self, user: str, **over: Any) -> str:
        now = int(time.time())
        c = claims(user) | {"role": "authenticated", "aud": "authenticated", "iss": self.issuer, "iat": now, "exp": now + 3600} | over
        return jwt.encode({k: v for k, v in c.items() if v is not None}, KEY, "ES256", {"kid": KID})

    def head(self, user: str | None = None, device: str | None = None) -> dict[str, str]:
        return ({"authorization": f"Bearer {self.token(user)}"} if user else {}) | ({"x-device-key": device} if device else {})

    def sql(self, q: str, *a: Any) -> list[dict[str, Any]]:
        with psycopg.connect(self.pg, autocommit=True, row_factory=dict_row) as c:
            cur = c.execute(q, a)  # type: ignore[arg-type]
            return cur.fetchall() if cur.description else []

    def body(self, *orders: tuple[str, list[tuple[str, int, float]]], name: str = "علي حسين", phone: str | None = None) -> dict[str, Any]:
        # موبايل جديد كل مرة، حتى حد الإغراق بالقاعدة ما يوگف الفحوص
        ph = phone or "07" + "".join(secrets.choice("0123456789") for _ in range(9))
        return {
            "cust": {"name": name, "phone": ph, "addr": "حي الجامعة، محلة 635", "floor": "الطابق الثاني"},
            "orders": [{"id": oid(), "shop": s, "items": [{"i": i, "p": p, "q": q} for i, p, q in items]} for s, items in orders],
        }

    def place(self, *orders: tuple[str, list[tuple[str, int, float]]], user: str | None = None, device: str | None = None) -> list[dict[str, Any]]:
        r = self.http.post("/v1/checkout", json=self.body(*orders), headers=self.head(user, device or secrets.token_hex(32)))
        assert r.status_code == 201, r.text
        return r.json()["orders"]


def oid() -> str:
    return "".join(secrets.choice("ABCDEFGHJKMNPQRSTUVWXYZ23456789") for _ in range(8))


@pytest.fixture(scope="session")
def w(migrated: str) -> Iterator[World]:
    js = ThreadingHTTPServer(("127.0.0.1", 0), _Jwks)
    threading.Thread(target=js.serve_forever, daemon=True).start()
    auth, port = f"http://127.0.0.1:{js.server_port}", free_port()
    s = Settings(
        db_url=migrated.replace("postgres@", "ziru_engine:test@"), supabase_url=auth, invoice_key="k" * 40, public_url=f"http://127.0.0.1:{port}",
        origins="https://xhhh55.github.io", env="dev", rate=100_000, checkout_rate=10_000,
    )  # type: ignore[arg-type]  # fmt: skip
    app = create_app(s)
    srv = uvicorn.Server(config(app, "127.0.0.1", port, trust="127.0.0.9"))
    t = threading.Thread(target=srv.run, daemon=True)
    t.start()
    while not srv.started:
        time.sleep(0.02)
        assert t.is_alive(), "السيرفر ما قام"
    world = World(f"http://127.0.0.1:{port}", f"{auth}/auth/v1", migrated, _Jwks, app.state.limits)
    yield world
    world.http.close()
    srv.should_exit = True
    t.join(10)
    js.shutdown()
    js.server_close()


@pytest.fixture(autouse=True)
def _fresh_limits(request: pytest.FixtureRequest) -> None:
    """كل فحص يبدي بحدود سرعة نظيفة."""
    if "w" in request.fixturenames:
        world: World = request.getfixturevalue("w")
        world.limits._b.clear()
        world.sql("delete from private.hits")
