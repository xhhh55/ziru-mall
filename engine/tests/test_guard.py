"""الحماية: الخطوة الثانية، طرد الأجهزة، الأخطاء، الزيارات، والنسخة الاحتياطية ترجع كاملة لقاعدة فارغة."""

import gzip
import json
import sys
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

import psycopg
import pytest
from conftest import C1, OWNER, V1, V2, World, claims, sid
from psycopg.rows import dict_row

ROOT = Path(__file__).parents[2]
sys.path.insert(0, str(ROOT / "db"))
import restore  # noqa: E402

STAFF = "00000000-0000-0000-0000-0000000000d9"
Do = Callable[..., Any]


@pytest.fixture
def do(w: World) -> Iterator[Do]:
    w.sql("delete from private.hits")
    w.sql(f"insert into auth.users(id,email) values ('{STAFF}','st9@x.test')")
    w.sql(f"insert into public.members(user_id,role,email,name,perms) values ('{STAFF}','staff','st9@x.test','موظف','{{orders}}')")

    def run(user: str | None, q: str, *a: Any, bad: str | None = None, aal: str = "aal1", ip: str = "", **more: Any) -> Any:
        try:
            with psycopg.connect(w.pg, row_factory=dict_row) as c:
                c.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps(claims(user, **({"aal": aal} | more))),))
                c.execute(
                    "select set_config('request.headers', %s, true)",
                    (json.dumps({"cf-connecting-ip": ip, "user-agent": "Mozilla/5.0 (iPhone) Safari/604"}),),
                )
                c.execute("set local role " + ("authenticated" if user else "anon"))  # type: ignore[arg-type]
                cur = c.execute(q, list(a))  # type: ignore[arg-type]
                rows = cur.fetchall() if cur.description else []
        except psycopg.Error as e:
            assert bad and bad in str(e), f"{user} {q}: {e}"
            return None
        assert not bad, f"{user} مفروض ينرفض: {q}"
        return rows[0]["r"] if len(rows) == 1 and list(rows[0]) == ["r"] else rows

    yield run
    w.sql("delete from auth.mfa_factors")
    w.sql("delete from private.spares")
    w.sql("delete from private.conf where k = 'mfa_team'")
    w.sql("delete from private.oops")
    w.sql("delete from private.visits")
    w.sql("delete from private.backups")
    w.sql(f"delete from auth.users where id = '{STAFF}'")
    for u in (OWNER, V1, V2, C1):
        w.sql(f"insert into auth.sessions(id, user_id) values ('{sid(u)}', '{u}') on conflict (id) do update set aal = 'aal1'")


def second(w: World, u: str) -> None:
    w.sql(f"insert into auth.mfa_factors(user_id) values ('{u}')")


DESK = "select public.desk() r"


def test_password_alone_is_not_enough(w: World, do: Do) -> None:
    assert do(OWNER, DESK)["role"] == "owner"
    second(w, OWNER)
    assert do(OWNER, DESK) == {"gate": "step"}
    for q in ("select * from public.orders", "select * from public.members", "select * from public.audit", "select * from public.notifications"):
        assert do(OWNER, q) == []
    for q in (
        "public.guard()",
        "public.watch()",
        "public.export_all()",
        "public.people()",
        "public.spare_make()",
        "public.kick()",
        "public.visits(current_date, current_date)",
    ):
        do(OWNER, f"select {q} r", bad="denied")
    # توكن يگول aal2 وجلسته بالقاعدة بعدها aal1
    assert do(OWNER, DESK, aal="aal2") == {"gate": "step"}
    w.sql(f"update auth.sessions set aal = 'aal2' where id = '{sid(OWNER)}'")
    assert do(OWNER, DESK, aal="aal2")["mfa"] is True
    assert do(OWNER, DESK) == {"gate": "step"}
    codes = do(OWNER, "select public.spare_make() r", aal="aal2")
    assert len(set(codes)) == 8
    assert not [x for x in w.sql("select h from private.spares") if x["h"] in codes]
    assert w.sql("select public.srv_spare(%s, %s) r", OWNER, codes[0].upper())[0]["r"] is True
    assert w.sql("select public.srv_spare(%s, %s) r", OWNER, codes[0])[0]["r"] is False
    assert w.sql("select public.srv_spare(%s, %s) r", V1, codes[1])[0]["r"] is False


def test_no_session_no_door(w: World, do: Do) -> None:
    assert do(OWNER, DESK, session_id=sid(V1)) == {"gate": "out"}
    assert do(OWNER, DESK, session_id=None) == {"gate": "out"}
    do(OWNER, "select public.export_all() r", session_id=sid(V1), bad="denied")
    w.sql(f"update auth.sessions set not_after = now() - interval '1 second' where id = '{sid(OWNER)}'")
    assert do(OWNER, DESK) == {"gate": "out"}
    w.sql(f"update auth.sessions set not_after = null where id = '{sid(OWNER)}'")


def test_kick(w: World, do: Do) -> None:
    w.sql(f"insert into auth.sessions(id, user_id) values ('00000000-0000-0000-0000-00000000aaaa', '{V1}')")
    lost = {"session_id": "00000000-0000-0000-0000-00000000aaaa"}
    assert do(V1, DESK, **lost)["role"] == "vendor"
    w.sql(
        f"insert into public.push_subs(user_id, endpoint, p256dh, auth, sid) values ('{V1}','https://fcm.googleapis.com/l','{'B' * 87}','{'a' * 22}','{lost['session_id']}')"
    )
    do(V2, "select public.kick(%s) r", lost["session_id"])
    assert do(V1, DESK, **lost)["role"] == "vendor"
    do(V1, "select public.kick_mate(%s) r", V2, bad="denied")
    assert do(V1, "select public.kick(%s) r", lost["session_id"]) == 1
    assert do(V1, DESK, **lost) == {"gate": "out"}
    assert w.sql(f"select count(*) n from public.push_subs where user_id = '{V1}'")[0]["n"] == 0
    assert do(V1, DESK)["role"] == "vendor"
    do(V1, "select public.kick(%s) r", sid(V1), bad="denied")
    assert do(OWNER, "select public.kick_mate(%s) r", V1) == 1
    assert do(V1, DESK) == {"gate": "out"}


def test_team_rule(w: World, do: Do) -> None:
    do(OWNER, "select public.guard_must(true) r", bad="mfa_first")
    second(w, OWNER)
    w.sql(f"update auth.sessions set aal = 'aal2' where id = '{sid(OWNER)}'")
    do(STAFF, "select public.guard_must(true) r", bad="denied")
    do(OWNER, "select public.guard_must(true) r", aal="aal2")
    assert do(STAFF, DESK) == {"gate": "enroll"}
    do(STAFF, "select public.people() r", bad="denied")
    assert do(V1, DESK)["role"] == "vendor"
    assert do(OWNER, "select public.guard() r", aal="aal2")["bare"] == ["موظف"]


def test_engine_respects_the_gate(w: World, do: Do) -> None:
    assert w.http.get("/v1/shop/orders", headers=w.head(V1)).status_code == 200
    second(w, V1)
    assert w.http.get("/v1/shop/orders", headers=w.head(V1)).status_code == 403
    w.sql(f"delete from auth.sessions where user_id = '{V2}'")
    assert w.http.get("/v1/shop/orders", headers=w.head(V2)).status_code == 403


def test_oops_has_no_people_in_it(w: World, do: Do) -> None:
    e = {
        "src": "site",
        "msg": "TypeError: x 07701234567 ali.k@mail.iq رقم ٠٧٧٠١٢٣٤٥٦٧",
        "page": "/orders/?id=ZAB&p=0770",
        "stack": "at https://a.b/c.js?tok=abc:1:2\neyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIx.abc",
    }
    for i in range(3):
        do(None, "select public.oops(%s::jsonb) r", json.dumps(e | {"msg": e["msg"] + f" {i}"}), ip="1.1.1.1")
    r = w.sql("select * from private.oops")
    assert len(r) == 1
    assert r[0]["n"] == 3
    for bad in ("0770", "٠٧٧", "mail.iq", "tok=", "eyJ", "id=ZAB"):
        assert bad not in json.dumps(r[0], default=str, ensure_ascii=False), bad
    assert r[0]["ua"] == "سفاري على آيفون"
    # الإغراق: تنبيه واحد، و20 بالعشر دقايق لكل شبكة
    for i in range(40):
        do(None, "select public.oops(%s::jsonb) r", json.dumps({"src": "site", "msg": "خطأ " + "abcdefghij"[i % 10] * (1 + i)}), ip="2.2.2.2")
    assert w.sql("select count(*) n from private.oops")[0]["n"] == 21
    assert w.sql("select count(*) n from public.notifications where kind = 'guard' and ref = 'watch'")[0]["n"] == 1
    do(None, "select public.oops(%s::jsonb) r", json.dumps({"src": "server", "msg": "مزوّر"}), ip="3.3.3.3")
    do(None, "select public.oops('[]') r")
    assert not w.sql("select 1 from private.oops where src = 'server'")
    do(V1, "select public.watch() r", bad="denied")
    d = do(OWNER, "select public.watch() r")
    assert len(d["oops"]) == 21
    do(OWNER, "select public.oops_done(%s) r", r[0]["id"])
    assert do(OWNER, DESK)["n"]["sick"] == 20
    do(None, "select public.oops(%s::jsonb) r", json.dumps(e), ip="1.1.1.2")
    assert do(OWNER, DESK)["n"]["sick"] == 21


def test_visits_count_pages_not_people(w: World, do: Do) -> None:
    go = "select public.visit(%s, %s, %s, %s, %s) r"
    do(None, go, "home", "", True, "instagram", True, ip="5.5.5.5")
    do(None, go, "product", "s1p1", False, "", True, ip="5.5.5.5")
    do(None, go, "store", "s1", False, "", True, ip="5.5.5.5")
    do(None, go, "product", "ماكو", False, "", True, ip="5.5.5.5")
    do(None, go, "../../etc", "", True, "", True, ip="5.5.5.5")
    do(None, go, "home", "", True, "evil<script>", False, ip="5.5.5.6")
    d = do(OWNER, "select public.visits(current_date - 1, current_date + 1) r")
    assert (d["in"], d["see"], d["on"]) == (2, 4, {"phone": 1, "desk": 1})
    assert {x["k"]: x["n"] for x in d["from"]} == {"instagram": 1, "direct": 1}
    s = do(V1, "select public.visits(current_date - 1, current_date + 1, 's2') r")
    assert s["see"] == 2
    assert "from" not in s
    assert do(V2, "select public.visits(current_date - 1, current_date + 1) r")["see"] == 0
    for _ in range(210):
        do(None, go, "home", "", False, "", False, ip="6.6.6.6")
    assert do(OWNER, "select public.visits(current_date - 1, current_date + 1) r")["see"] == 204
    cols = {
        x["column_name"] for x in w.sql("select column_name from information_schema.columns where table_schema = 'private' and table_name = 'visits'")
    }
    assert cols == {"day", "k", "ref", "n"}


def test_backup_key(w: World, do: Do) -> None:
    was = w.sql("select v from private.conf where k = 'push_key'")
    w.sql("insert into private.conf values ('push_key','lab-key') on conflict (k) do update set v = excluded.v")
    for k in (None, "x", ""):
        assert w.sql("select public.srv_snap(%s) r", k)[0]["r"] is None
    for u in (None, V1, OWNER):
        do(u, "select public.srv_snap('lab-key') r", bad="permission denied")
    for i in range(40):
        w.sql("insert into private.backups(name, at, size, rows_) values (%s, now() - make_interval(days => %s), 1, 1)", f"n{i}", 40 - i)
    gone = w.sql("select public.srv_snap_done('lab-key', 'new', 5, 9) r")[0]["r"]
    left = {x["name"] for x in w.sql("select name from private.backups")}
    assert "new" in left
    assert not left & set(gone)
    assert {f"n{i}" for i in range(27, 40)} <= left
    assert len(left) <= 14 + 3
    w.sql("delete from private.conf where k = 'push_key'")
    if was:
        w.sql("insert into private.conf values ('push_key', %s)", was[0]["v"])


def test_restore_into_an_empty_database(w: World, do: Do, tmp_path: Path) -> None:
    do(None, "select public.visit('home') r")
    w.sql("select private.log('shop.edit', 's1', 'فحص')")
    snap = w.sql("select private.snap() r")[0]["r"]
    assert snap["n"]["auth.users"] >= 5
    assert not [t for t in snap["tables"] if any(k in json.dumps(snap["tables"][t]) for k in ("encrypted_password", "push_key", "vapid"))]
    # كل جدول بـpublic يا بالنسخة يا مكتوب ليش لا
    tables = {"public." + x["t"] for x in w.sql("select tablename t from pg_tables where schemaname = 'public'")}
    assert tables - set(snap["tables"]) == {"public.notifications", "public.push_subs"}
    f = tmp_path / "b.json.gz"
    f.write_bytes(gzip.compress(json.dumps(snap).encode()))
    url = w.pg.rsplit("/", 1)[0] + "/back"
    with psycopg.connect(w.pg, autocommit=True) as c:
        c.execute("drop database if exists back")
        c.execute("create database back")
    boot = "\n".join(x for x in (ROOT / "engine/tests/boot.sql").read_text().splitlines() if not x.startswith("create role"))
    with psycopg.connect(url, autocommit=True) as c:
        c.execute(boot)  # type: ignore[arg-type]
        for m in sorted((ROOT / "db").glob("0*.sql")):
            with c.transaction():
                c.execute(m.read_text())  # type: ignore[arg-type]
    with pytest.raises(SystemExit, match="مو فارغة"):
        restore.restore(str(f), w.pg)
    done = restore.restore(str(f), url)
    assert done == snap["n"]
    with psycopg.connect(url) as c:
        again = c.execute("select private.snap()").fetchone()
        assert again
        for t, rows in snap["tables"].items():
            key = lambda r: json.dumps(r, sort_keys=True)  # noqa: E731
            assert sorted(map(key, again[0]["tables"][t])) == sorted(map(key, rows)), t
        # العدّادات كملت: صف جديد ما يصطدم برقم قديم
        c.execute("select private.log('shop.edit', 's1', 'بعد الاسترجاع')")
    with pytest.raises(SystemExit, match="مو فارغة"):
        restore.restore(str(f), url)
    with psycopg.connect(w.pg, autocommit=True) as c:
        c.execute("drop database back")
