import base64
import json
import socket
import threading
import time
from pathlib import Path

import jwt
import psycopg
import pytest
from conftest import C1, KID, OWNER, V1, V2, World
from cryptography.hazmat.primitives.asymmetric import ec
from pydantic import ValidationError

from ziru.security import Limits
from ziru.settings import Settings


def raw(head: dict[str, str], body: dict[str, object], sig: bytes = b"") -> str:
    b = lambda v: base64.urlsafe_b64encode(v).rstrip(b"=").decode()  # noqa: E731
    return f"{b(json.dumps(head).encode())}.{b(json.dumps(body).encode())}.{b(sig)}"


def test_forged_tokens(w: World) -> None:
    now = int(time.time())
    good = {"sub": V1, "role": "authenticated", "aud": "authenticated", "iss": w.issuer, "exp": now + 600}
    other = ec.generate_private_key(ec.SECP256R1())
    bad = {
        "بلا توقيع": raw({"alg": "none", "kid": KID}, good),
        "none بحروف كبيرة": raw({"alg": "NONE", "kid": KID}, good),
        "مفتاح غريب": jwt.encode(good, other, "ES256", {"kid": KID}),
        "مفتاح مجهول": jwt.encode(good, other, "ES256", {"kid": "x"}),
        "سر مشترك": raw({"alg": "HS256", "kid": KID}, good, b"x" * 32),
        "منتهي": w.token(V1, exp=now - 60),
        "بلا انتهاء": w.token(V1, exp=None),
        "لغير موقع": w.token(V1, iss="https://evil.example/auth/v1"),
        "لغير جمهور": w.token(V1, aud="other"),
        "دور خادم": w.token(V1, role="service_role"),
        "رقم مو رقم": w.token("1 or 1=1"),
        "كلام": "abc.def.ghijklmnopqrstu",
    }
    for why, t in bad.items():
        r = w.http.get("/v1/shop/orders", headers={"authorization": f"Bearer {t}"})
        assert r.status_code == 401, why
    assert w.http.get("/v1/shop/orders", headers=w.head(V1)).status_code == 200


def test_unknown_keys_do_not_hammer_auth_server(w: World) -> None:
    other = ec.generate_private_key(ec.SECP256R1())
    before = w.jwks.hits
    for i in range(40):
        w.http.get("/v1/shop/orders", headers={"authorization": "Bearer " + jwt.encode({"sub": V1}, other, "ES256", {"kid": f"k{i}"})})
    assert w.jwks.hits - before <= 1


def test_roles(w: World) -> None:
    o = w.place(("s1", [("s1p1", 9000, 1)]))[0]
    for path in ("/v1/shop/orders", "/v1/shop/report", "/v1/shop/printers", "/v1/admin/audit"):
        assert w.http.get(path).status_code == 401
        assert w.http.get(path, headers=w.head(C1)).status_code == 403
    # محل يمد إيده على محل ثاني، بكل باب
    h = w.head(V2)
    assert w.http.get("/v1/shop/orders?shop=s1", headers=h).status_code == 403
    assert w.http.get("/v1/shop/printers?shop=s1", headers=h).status_code == 403
    assert w.http.get("/v1/shop/statement?shop=s1&since=2026-01-01&until=2026-12-31", headers=h).status_code == 403
    assert w.http.post(f"/v1/shop/orders/{o['id']}/status", json={"status": "ok"}, headers=h).status_code == 404
    assert w.http.get(f"/v1/shop/orders/{o['id']}/invoice.pdf", headers=h).status_code == 404
    assert o["id"] not in w.http.get("/v1/shop/orders", headers=h).text
    assert w.http.get("/v1/admin/audit", headers=w.head(V1)).status_code == 403
    assert w.http.get("/v1/admin/audit", headers=w.head(OWNER)).status_code == 200
    assert w.http.get("/v1/shop/orders", headers=w.head(OWNER)).status_code == 404
    assert w.http.get("/v1/shop/orders?shop=s1", headers=w.head(OWNER)).status_code == 200


def test_fired_vendor_is_out_at_once(w: World) -> None:
    w.sql("insert into auth.users(id) values ('00000000-0000-0000-0000-0000000000b3')")
    w.sql("insert into public.members values ('00000000-0000-0000-0000-0000000000b3','vendor','s3','v3@x.test')")
    h = w.head("00000000-0000-0000-0000-0000000000b3")
    assert w.http.get("/v1/shop/orders", headers=h).status_code == 200
    w.sql("delete from public.members where shop_id = 's3'")
    assert w.http.get("/v1/shop/orders", headers=h).status_code == 403


def test_injection_strings_stay_text(w: World) -> None:
    evil = "'; drop table public.orders; --"
    b = w.body(("s1", [("s1p1", 9000, 1)]), name=evil)
    assert w.http.post("/v1/checkout", json=b, headers=w.head(device="e" * 64)).status_code == 201
    row = w.sql("select data->'cust'->>'name' as n from public.orders where id = %s", b["orders"][0]["id"])[0]
    assert row["n"] == evil
    assert w.http.get("/v1/admin/audit", params={"shop": evil}, headers=w.head(OWNER)).json()["rows"] == []


def test_big_bodies(w: World) -> None:
    big = b'{"x":"' + b"a" * 200_000 + b'"}'
    assert w.http.post("/v1/checkout", content=big, headers={"content-type": "application/json"}).status_code == 413

    def parts():
        for _ in range(50):
            yield b"a" * 4000

    assert w.http.post("/v1/checkout", content=parts(), headers={"content-type": "application/json"}).status_code == 413


def test_headers_cors_and_errors(w: World) -> None:
    ok = "https://xhhh55.github.io"
    r = w.http.get("/v1/orders", headers={"origin": ok})
    assert r.status_code == 401
    assert r.headers["access-control-allow-origin"] == ok
    assert r.headers["cache-control"] == "no-store"
    assert r.headers["x-content-type-options"] == "nosniff"
    assert "default-src 'none'" in r.headers["content-security-policy"]
    assert "max-age" in r.headers["strict-transport-security"]
    assert "server" not in r.headers
    for o in ("https://evil.example", "https://xhhh55.github.io.evil.example", "null"):
        assert "access-control-allow-origin" not in w.http.get("/v1/orders", headers={"origin": o}).headers
    pre = w.http.options("/v1/checkout", headers={"origin": "https://evil.example", "access-control-request-method": "POST"})
    assert "access-control-allow-origin" not in pre.headers
    n = w.http.get("/nope")
    assert n.status_code == 404
    assert set(n.json()) == {"error", "message"}
    # القيمة اللي انكتبت غلط ما ترجع بالجواب
    r = w.http.post("/v1/checkout", json={"secret-word": 1}, headers=w.head(device="e" * 64))
    assert "secret-word" not in r.json()["message"]


def test_spoofed_ip_header_is_ignored(w: World) -> None:
    """X-Forwarded-For من غير الوكيل المعروف ما يغيّر الشبكة، فما ينفع لكسر حد السرعة."""
    before = len(w.limits._b)
    for i in range(20):
        w.http.get("/v1/catalog", headers={"cf-connecting-ip": f"9.9.9.{i}", "x-forwarded-for": f"9.9.9.{i}"})
    assert len(w.limits._b) <= before + 1


def test_limiter() -> None:
    x = Limits(60, cap=100)
    assert [x.take("a") for _ in range(61)].count(True) == 60
    assert x.take("b")
    for i in range(500):
        x.take(f"n{i}")
    assert len(x._b) <= 100
    y = Limits(60)
    y.punish("p")
    y.punish("p")
    assert not y.take("p")


def test_engine_role_is_boxed(w: World) -> None:
    """حتى لو انسرقت كلمة سر المحرّك: ما يقرا الطلبات ولا الزبائن مباشرة، وما يمسح فاتورة ولا سجل."""
    o = w.place(("s1", [("s1p1", 9000, 1)]))[0]
    w.http.post(f"/v1/shop/orders/{o['id']}/status", json={"status": "ok"}, headers=w.head(V1))
    assert w.http.get(f"/v1/shop/orders/{o['id']}/invoice.pdf", headers=w.head(V1)).status_code == 200
    deny = [
        "select * from public.orders", "select * from public.customers", "select * from auth.users", "select * from private.otp", "delete from engine.invoices",
        "update engine.invoices set n = 1", "truncate engine.audit", "delete from engine.audit", "insert into engine.invoices(order_id, shop_id, year, n, doc) values ('AAAAAAAA','s1',2026,999,'{}')",
        "update engine.invoice_counters set n = 1", "set role service_role", "set role postgres", "create table public.x(a int)", "create table engine.x(a int)",
        "select public.srv_user('owner@x.test')", "copy (select 1) to program 'id'", "select pg_read_file('/etc/passwd')", "alter table engine.audit disable trigger all",
    ]  # fmt: skip
    with psycopg.connect(w.pg.replace("postgres@", "ziru_engine:test@"), autocommit=True) as c:
        for q in deny:
            with pytest.raises(psycopg.errors.InsufficientPrivilege):
                c.execute(q)  # type: ignore[arg-type]
    with pytest.raises(psycopg.errors.RaiseException, match="frozen"):
        w.sql("update engine.invoices set doc = '{}'")
    with pytest.raises(psycopg.errors.RaiseException, match="frozen"):
        w.sql("delete from engine.audit")


def test_site_visitors_cannot_reach_engine_schema(w: World) -> None:
    for role in ("anon", "authenticated"):
        with psycopg.connect(w.pg, autocommit=True) as c:
            c.execute(f"set role {role}")  # type: ignore[arg-type]
            for q in (
                "select * from engine.invoices",
                "select * from engine.printers",
                "select engine.issue_invoice('AAAAAAAA', null)",
                "select engine.job_doc(1, gen_random_uuid())",
            ):
                with pytest.raises(psycopg.errors.InsufficientPrivilege):
                    c.execute(q)  # type: ignore[arg-type]


def test_audit_trail(w: World) -> None:
    o = w.place(("s1", [("s1p1", 9000, 1)]))[0]
    w.http.post(f"/v1/shop/orders/{o['id']}/status", json={"status": "ok"}, headers=w.head(V1) | {"x-request-id": "trace-12345"})
    row = next(x for x in w.http.get("/v1/admin/audit?shop=s1", headers=w.head(OWNER)).json()["rows"] if x["ref"].startswith(o["id"]))
    assert (row["action"], row["actor"], row["req"]) == ("order.status", V1, "trace-12345")


def test_logs_have_no_customer_data(w: World, caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level("INFO")
    o = w.place(("s1", [("s1p1", 9000, 1)]), device="7" * 64)[0]
    w.http.get(f"/v1/orders/{o['id']}/invoice.pdf", headers=w.head(device="7" * 64))
    # السجل ينكتب بعد ما يوصل الجواب للزبون بلحظة، فننتظره
    end = time.monotonic() + 3
    while "invoice.pdf" not in (txt := " ".join(str(r.__dict__) for r in caplog.records if r.name.startswith("ziru"))) and time.monotonic() < end:
        time.sleep(0.02)
    assert "/v1/orders/{oid}/invoice.pdf" in txt
    for secret in (o["id"], o["cust"]["phone"], o["cust"]["name"], "7" * 64):
        assert secret not in txt


def test_settings_refuse_weak_values() -> None:
    base = {"db_url": "x", "supabase_url": "https://a.supabase.co", "public_url": "https://api.a.com", "invoice_key": "k" * 32}
    assert Settings(**base, origins="https://a.com, https://b.com").origins == ("https://a.com", "https://b.com")  # type: ignore[arg-type]
    for over in (
        {"invoice_key": "short"},
        {"origins": "*"},
        {"origins": "http://a.com"},
        {"origins": "https://*.a.com"},
        {"public_url": "https://a.com/x"},
    ):
        with pytest.raises(ValidationError):
            Settings(**(base | over))  # type: ignore[arg-type]
    assert "k" * 32 not in repr(Settings(**base))  # type: ignore[arg-type]


def test_docs_are_closed_in_production() -> None:
    from ziru.app import create_app

    s = Settings(db_url="postgresql://x", supabase_url="https://a.supabase.co", public_url="https://api.a.com", invoice_key="k" * 32)  # type: ignore[arg-type]
    app = create_app(s)
    assert app.docs_url is None
    assert app.openapi_url is None


def test_half_open_connections_do_not_block(w: World) -> None:
    port = int(w.url.rsplit(":", 1)[1])
    socks = [socket.create_connection(("127.0.0.1", port)) for _ in range(60)]
    try:
        for s in socks:
            s.sendall(b"POST /v1/checkout HTTP/1.1\r\nHost: x\r\nContent-Length: 100\r\n\r\n{")
        assert w.http.get("/ready").json()["ok"] is True
    finally:
        for s in socks:
            s.close()


def test_schema_file_is_current(w: World) -> None:
    """openapi.json اللي يعتمد عليه الموقع والتطبيقات لازم يطابق الكود."""
    f = Path(__file__).parents[1] / "openapi.json"
    now = json.dumps(w.http.get("/openapi.json").json(), ensure_ascii=False, indent=1) + "\n"
    if not f.exists():
        f.write_text(now)
    assert f.read_text() == now, "شغّل: uv run python -m ziru.schema"


def test_events_stop_with_session(w: World) -> None:
    """خط الأحداث ما يعيش أطول من الجلسة."""
    t = w.token(V1, exp=int(time.time()) + 2)
    got: list[str] = []

    def read() -> None:
        with w.http.stream("GET", "/v1/shop/events", headers={"authorization": f"Bearer {t}"}) as r:
            got.extend(r.iter_lines())

    th = threading.Thread(target=read, daemon=True)
    th.start()
    th.join(8)
    assert not th.is_alive()
    assert "event: expired" in got


def test_events_survive_database_restart(w: World) -> None:
    """خط الأحداث انقطع من القاعدة: يرجع وحده، والسيرفر يبقى شغّال."""
    assert w.http.get("/ready").json()["events"] is True
    w.sql("select pg_terminate_backend(pid) from pg_stat_activity where application_name like 'ziru-%%'")
    end = time.monotonic() + 10
    back = False
    while time.monotonic() < end and not back:
        time.sleep(0.2)
        r = w.http.get("/ready")
        back = r.status_code == 200 and r.json()["events"]
    assert back
    assert w.http.get("/v1/shop/orders", headers=w.head(V1)).status_code == 200
