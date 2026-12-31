"""يوم الافتتاح: طلب التجربة ما يلمس أي رقم، والقوائم تتأشر من اللي صار فعلاً."""

import json
from collections.abc import Callable, Iterator
from typing import Any

import psycopg
import pytest
from conftest import C1, OWNER, V1, V2, World
from psycopg.rows import dict_row

STAFF = "00000000-0000-0000-0000-0000000000d7"
Do = Callable[..., Any]


@pytest.fixture
def do(w: World) -> Iterator[Do]:
    w.sql(f"insert into auth.users(id,email) values ('{STAFF}','st7@x.test')")
    w.sql(f"insert into public.members(user_id,role,email,name,perms) values ('{STAFF}','staff','st7@x.test','موظف طلبات','{{orders}}')")

    def run(user: str | None, q: str, *a: Any, bad: str | None = None) -> Any:
        try:
            with psycopg.connect(w.pg, row_factory=dict_row) as c:
                c.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps({"sub": user} if user else {}),))
                c.execute("set local role " + ("authenticated" if user else "anon"))  # type: ignore[arg-type]
                rows = c.execute(q, list(a)).fetchall()  # type: ignore[arg-type]
        except psycopg.Error as e:
            assert bad and bad in str(e), f"{user} {q}: {e}"
            return None
        assert not bad, f"{user} مفروض ينرفض: {q}"
        return rows[0]["r"] if len(rows) == 1 and list(rows[0]) == ["r"] else rows

    yield run
    w.sql("delete from public.drills")
    w.sql("delete from public.notifications where kind = 'drill'")
    w.sql("update public.members set did = '{}'")
    w.sql(f"delete from auth.users where id = '{STAFF}'")


def counts(w: World) -> list[Any]:
    return w.sql(
        """select (select count(*) from public.orders) o, (select count(*) from public.order_items) i, (select count(*) from engine.invoices) v,
        (select coalesce(sum(stock),0) from public.products) st, (select sum(sold) from public.products) so, (select n from private.ver) ver"""
    )


def test_drill_touches_nothing(w: World, do: Do) -> None:
    was, desk = counts(w), do(V1, "select public.desk() r")["n"]
    do(V1, "select public.drill_start()")
    d = do(V1, "select status, data, done_at from public.drills")[0]
    assert d["status"] == "new" and d["done_at"] is None and d["data"]["items"] and d["data"]["cust"]["name"] == "زبون تجربة"
    assert d["data"]["total"] == sum(x["p"] * x["q"] for x in d["data"]["items"]) + d["data"]["fee"]
    assert do(V1, "select public.desk() r")["n"]["drill"] == 1
    for st in ("ok", "prep", "ship", "done"):
        do(V1, "select public.drill_step(%s)", st)
    assert counts(w) == was
    now = do(V1, "select public.desk() r")["n"]
    assert now == desk | {"drill": 0}
    assert do(V1, "select public.opening() r")["shop"]["drilled"] is True
    assert w.sql("select count(*) n from public.notifications where kind = 'drill' and shop_id = 's1'")[0]["n"] == 1
    assert w.sql("select ref from public.notifications where kind = 'drill' and shop_id is null and user_id is null")[0]["ref"] == "s1"


def test_drill_order_and_repeat(w: World, do: Do) -> None:
    do(V1, "select public.drill_step('ok')", bad="late")
    do(V1, "select public.drill_start()")
    do(V1, "select public.drill_start()", bad="many")
    for st in ("new", "prep", "done", None):
        do(V1, "select public.drill_step(%s)", st, bad="bad")
    do(V1, "select public.drill_step('ok')")
    do(V1, "select public.drill_step('cancel')")
    do(V1, "select public.drill_step('prep')", bad="late")
    assert do(V1, "select public.opening() r")["shop"]["drilled"] is False
    w.sql("update public.drills set created_at = now() - interval '1 minute', done_at = '2026-01-01'")
    do(V1, "select public.drill_start()")
    # عادها: اللي خلّصه قبل يبقى محسوب، وصاحب المول ما ينزعج مرتين
    for st in ("ok", "prep", "ship", "done"):
        do(V1, "select public.drill_step(%s)", st)
    assert w.sql("select done_at::date::text d from public.drills")[0]["d"] == "2026-01-01"
    assert not w.sql("select 1 from public.notifications where kind = 'drill' and shop_id is null")


def test_drill_belongs_to_its_shop(w: World, do: Do) -> None:
    do(V2, "select public.drill_start('s1')", bad="denied")
    do(C1, "select public.drill_start('s1')", bad="denied")
    do(STAFF, "select public.drill_start('s1')", bad="denied")
    do(None, "select public.drill_start('s1')", bad="permission denied")
    do(OWNER, "select public.drill_start('none')", bad="shop")
    do(OWNER, "select public.drill_start('s1')")
    do(OWNER, "select public.drill_step('ok')", bad="denied")
    assert do(V2, "select * from public.drills") == [] and do(C1, "select * from public.drills") == []
    do(None, "select * from public.drills", bad="permission denied")
    do(V1, "update public.drills set status = 'done' returning 1", bad="permission denied")
    w.sql("update public.products set live = false where shop_id = 's2'")
    do(V2, "select public.drill_start()", bad="goods")
    w.sql("update public.products set live = true where shop_id = 's2'")


def test_lists_tick_from_the_database(w: World, do: Do) -> None:
    for who in (C1, STAFF):
        assert do(who, "select public.opening() r") is None
    do(None, "select public.opening() r", bad="permission denied")
    v = do(V1, "select public.opening() r")
    assert v["shop"]["id"] == "s1" and v["pass"] is False and v["push"] is False and "shops" not in v
    do(V1, "select public.did('pass')")
    assert do(V1, "select public.opening() r")["pass"] is True
    # صاحب المول طلعله كلمة سر جديدة بعدها: ترجع مطلوبة
    w.sql("insert into public.audit(act, ref, at) values ('shop.account', 's1', now() + interval '1 second')")
    assert do(V1, "select public.opening() r")["pass"] is False
    w.sql("delete from public.audit where act = 'shop.account'")
    do(V1, "select public.did('role')", bad="bad")
    do(C1, "select public.did('pass')", bad="denied")
    o = do(OWNER, "select public.opening() r")
    assert {x["id"] for x in o["shops"]} >= {"s1", "s2"} and "pass" not in o
    s1 = next(x for x in o["shops"] if x["id"] == "s1")
    assert s1["acct"] is True and s1["seen"] is None and s1["drilled"] is False and s1["up"] == s1["goods"]
    w.sql("update public.shops set demo = true where id = 's2'")
    w.sql(f"update auth.users set last_sign_in_at = now() where id = '{V1}'")
    o = do(OWNER, "select public.opening() r")
    assert o["demo"] == 1 and all(x["id"] != "s2" for x in o["shops"])
    assert next(x for x in o["shops"] if x["id"] == "s1")["seen"]
    w.sql("update public.shops set demo = false where id = 's2'")
    w.sql("update auth.users set last_sign_in_at = null")
    do(OWNER, "select public.did('hide')")
    assert "hide" in do(OWNER, "select public.opening() r")["did"]
    do(OWNER, "select public.did('show')")
    assert "hide" not in do(OWNER, "select public.opening() r")["did"]
