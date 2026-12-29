"""لوحة التحكم: كل دور يشوف ويسوي اللي إله بس. فريق، محل، سائق، زبون، وزائر."""

import json
import secrets
from collections.abc import Callable, Iterator
from datetime import date, timedelta
from typing import Any

import psycopg
import pytest
from conftest import C1, C2, OWNER, V1, V2, World, oid
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

STAFF, STAFF2, D1, D2, OFF = (f"00000000-0000-0000-0000-0000000000{x}" for x in ("d1", "d2", "e1", "e2", "f1"))
Do = Callable[..., Any]


@pytest.fixture(scope="module")
def do(w: World) -> Iterator[Do]:
    w.sql(
        f"""insert into auth.users(id,email) values ('{STAFF}','st@x.test'),('{STAFF2}','st2@x.test'),('{D1}','d1@x.test'),('{D2}','d2@x.test'),('{OFF}','off@x.test')"""
    )
    w.sql(f"""insert into public.members(user_id,role,email,name,phone,perms,active) values ('{STAFF}','staff','st@x.test','موظف طلبات','','{{orders,support}}',true),('{STAFF2}','staff','st2@x.test','موظف بضاعة','','{{catalog}}',true),
      ('{D1}','driver','d1@x.test','سائق أول','07700000001','{{}}',true),('{D2}','driver','d2@x.test','سائق ثاني','07700000002','{{}}',true),('{OFF}','staff','off@x.test','موقوف','','{{orders,catalog,site,support,reports}}',false)""")

    def run(user: str | None, q: str, *a: Any, bad: str | None = None) -> Any:
        try:
            with psycopg.connect(w.pg, row_factory=dict_row) as c:
                c.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps({"sub": user} if user else {}),))
                c.execute("set local role " + ("authenticated" if user else "anon"))  # type: ignore[arg-type]
                cur = c.execute(q, [json.dumps(x) if isinstance(x, dict) else x for x in a])  # type: ignore[arg-type]
                rows = cur.fetchall() if cur.description else []
        except psycopg.Error as e:
            assert bad and bad in str(e), f"{user} {q}: {e}"
            return None
        assert not bad, f"{user} مفروض ينرفض: {q}"
        return rows[0]["r"] if len(rows) == 1 and list(rows[0]) == ["r"] else rows

    yield run
    w.sql("delete from public.orders where data->'cust'->>'name' = 'فحص اللوحة'")
    w.sql("delete from public.shops where id not in ('s1','s2','s3')")
    w.sql("delete from public.products where id not in ('s1p1','s1p2','s1p3','s2p1','s2p2','s3p1')")
    w.sql("update public.products set src = null, live = true")
    w.sql("delete from public.tickets")
    w.sql(f"delete from auth.users where id in ('{STAFF}','{STAFF2}','{D1}','{D2}','{OFF}')")


def buy(
    do: Do, shop: str = "s1", items: list[tuple[str, int, float]] | None = None, user: str | None = None, key: str | None = None, **more: Any
) -> tuple[str, str]:
    i, k = oid(), key or secrets.token_hex(32)
    o = {"id": i, "shopId": shop, "items": [{"i": a, "p": p, "q": q} for a, p, q in (items or [("s1p2", 8750, 2)])],
         "cust": {"name": "فحص اللوحة", "phone": "07701110001", "addr": "المنصور، شارع 14"}} | more  # fmt: skip
    do(user, "select public.place_order(%s, %s) r", o, k)
    return i, k


def notes(w: World, where: str) -> list[dict[str, Any]]:
    return w.sql(f"select kind, title, ref from public.notifications where {where} order by id desc limit 3")


CALLS = [
    ("public.open_shop('{\"name\":\"محل\"}')", "denied"), ("public.edit_shop('s1','{\"name\":\"مخترق\"}')", "denied"), ("public.sort_shops('{s1}')", "denied"),
    ("public.save_product('{\"id\":\"s1p1\",\"p\":1}')", "denied"), ("public.save_product('{\"shop\":\"s1\",\"n\":\"a\",\"d\":\"tiles\",\"p\":1}')", "denied"),
    ("public.set_products('{s1p1}','{\"live\":false}')", "denied"), ("public.link_product('s1p1','[{\"id\":\"s2\"}]')", "denied"), ("public.move_products('{s1p1}','s2')", "denied"),
    ("public.drop_products('{s1p1}')", "denied"), ("public.free_media('{shops/s1/a}')", "denied"), ("public.drop_demo()", "denied"), ("public.drivers()", "denied"),
    ("public.people()", "denied"), ("public.stats(current_date, current_date)", "denied"), ("public.desk()", "denied"), ("public.export_all()", "denied"),
    ("public.set_ticket(1,'done')", "denied"), ("public.save_shop('{\"id\":\"s1\",\"name\":\"x\",\"items\":[{\"id\":\"s1p1\",\"n\":\"a\",\"d\":\"tiles\",\"p\":1}]}')", "denied"),
    ("public.set_style('s1', null)", "denied"), ("public.hide_review(1, true)", "denied"), ("public.push_on('{}')", "denied"),
]  # fmt: skip


@pytest.mark.parametrize("who", [C1, OFF, None])
def test_strangers_can_do_nothing(do: Do, who: str | None) -> None:
    """زبون داخل بحسابه، موظف موقوف، وزائر: ولا دالة إدارة تشتغل."""
    for q, code in CALLS:
        do(who, f"select {q} r", bad=code if who else "permission denied")


def test_server_only(do: Do) -> None:
    for u in (OWNER, None):
        for q in ("srv_push(1,'x')", "srv_conf('vapid_key')", "srv_push_dead('{1}')", "srv_free_media('{a}')"):
            do(u, f"select public.{q} r", bad="permission denied")
        do(u, "select * from private.conf", bad="permission denied")


def test_open_and_edit_shop(do: Do, w: World) -> None:
    sid = do(STAFF2, "select public.open_shop(%s) r", {"name": " محل جديد <b> ", "area": "الدورة", "fee": 4000, "eta": 2})
    s = next(x for x in do(None, "select public.catalog() r")["shops"] if x["id"] == sid)
    assert (s["name"], s["fee"], s["items"]) == ("محل جديد b", 4000, [])
    do(STAFF, "select public.open_shop(%s) r", {"name": "بلا صلاحية"}, bad="denied")
    do(OWNER, "select public.edit_shop(%s, %s) r", sid, {"live": False})
    assert sid not in [x["id"] for x in do(None, "select public.catalog() r")["shops"]]
    assert do(None, "select id from public.shops where id = %s", sid) == []
    # المحل يعدّل نفسه بس، وما يكدر يظهر أو يخفي
    do(V1, "select public.edit_shop('s1', %s) r", {"hours": "8 - 5", "live": False})
    assert w.sql("select hours, live from public.shops where id='s1'") == [{"hours": "8 - 5", "live": True}]
    do(V1, "select public.edit_shop('s2', %s) r", {"hours": "x"}, bad="denied")
    do(OWNER, "select public.edit_shop('s1', %s) r", {"name": ""}, bad="name")


def test_products(do: Do, w: World) -> None:
    pid = do(
        V1,
        "select public.save_product(%s) r",
        {"shop": "s1", "n": "مادة المحل", "d": "tiles", "p": 7000, "st": 4, "sc": ["trade"], "ph": "shops/s1/aa-0", "xp": ["shops/s1/aa-1"]},
    )
    x = next(i for s in do(None, "select public.catalog() r")["shops"] if s["id"] == "s1" for i in s["items"] if i["id"] == pid)
    assert (x["p"], x["st"], x["sc"], x["xp"]) == (7000, 4, ["trade"], ["shops/s1/aa-1"])
    do(V2, "select public.save_product(%s) r", {"id": pid, "p": 1}, bad="denied")
    do(V1, "select public.save_product(%s) r", {"shop": "s2", "n": "x", "d": "tiles", "p": 1}, bad="denied")
    # المخزون: بعد ما شاف 4 انباعت وحدة، وهو ما غيّر المخزون
    w.sql("update public.products set stock = 3 where id = %s", pid)
    do(V1, "select public.save_product(%s) r", {"id": pid, "p": 7500, "st": 4, "st0": 4})
    assert w.sql("select price::int p, stock::int s from public.products where id = %s", pid) == [{"p": 7500, "s": 3}]
    # المخفي ما ينطلب
    assert do(V1, "select public.set_products(array[%s, 's2p1'], %s) r", pid, {"live": False}) == 1
    with pytest.raises(AssertionError, match="price"):
        buy(do, items=[(pid, 7500, 1)])
    assert do(OWNER, "select public.set_products(array[%s], %s) r", pid, {"pct": -10, "live": True}) == 1
    assert w.sql("select price::int p from public.products where id = %s", pid)[0]["p"] == 6750
    do(V1, "select public.save_product(%s) r", {"id": pid, "ph": "../../x"}, bad="products_photo_check")
    # لوحة قديمة ما تشوف المخفي، فما تمسحه
    w.sql("update public.products set live = false where id = %s", pid)
    items = next(s for s in do(None, "select public.catalog() r")["shops"] if s["id"] == "s1")["items"]
    do(
        V1,
        "select public.save_shop(%s) r",
        {"id": "s1", "name": "بيت الكاشي", "area": "الكرادة", "fee": 5000, "items": [{**i, "st0": i.get("st")} for i in items]},
    )
    assert w.sql("select 1 from public.products where id = %s", pid)
    assert do(V2, "select public.drop_products(array[%s]) r", pid) == 0
    assert do(V1, "select public.drop_products(array[%s]) r", pid) == 1


def test_import(do: Do, w: World) -> None:
    rows = [
        {"n": "كاشي مستورد", "d": "tiles", "p": 12000, "u": "م²", "st": 40},
        {"n": "بلا سعر", "d": "tiles"},
        {"n": "ويا صورة", "d": "tiles", "p": 900, "ph": "shops/s1/im-1"},
        {"n": "صورة غيره", "d": "tiles", "p": 900, "ph": "shops/s2/im-1"},
    ]
    a = do(V1, "select public.import_products('s1', %s) r", Jsonb(rows))
    assert [x["s"] for x in a] == ["new", "bad", "new", "bad"]
    # بلا صورة تبقى مخفية، وأول صورة تطلعها
    live = "select live from public.products where id = %s"
    assert [w.sql(live, a[i]["id"])[0]["live"] for i in (0, 2)] == [False, True]
    # نفس الملف مرة ثانية ما يكرر، والسعر الجديد يتعدل وحده
    assert [x["s"] for x in do(V1, "select public.import_products('s1', %s) r", Jsonb([rows[0], {"n": "ويا صورة", "p": 950}]))] == ["same", "edit"]
    assert do(V1, "select public.import_products('s1', %s) r", Jsonb([{"id": a[0]["id"], "ph": "shops/s1/im-2"}]))[0]["s"] == "edit"
    assert w.sql(live, a[0]["id"])[0]["live"]
    do(V2, "select public.import_products('s1', %s) r", Jsonb(rows), bad="denied")
    do(None, "select public.import_products('s1', %s) r", Jsonb(rows), bad="permission denied")
    # محل ما يوصل لمادة غيره بالكود
    assert do(V2, "select public.import_products('s2', %s) r", Jsonb([{"id": a[0]["id"], "p": 1}]))[0]["s"] == "bad"
    assert do(V1, "select public.drop_products(array[%s,%s]) r", a[0]["id"], a[2]["id"]) == 2


def test_link_and_move(do: Do, w: World) -> None:
    assert do(STAFF2, "select public.link_product('s1p1', %s) r", json.dumps([{"id": "s2", "p": 9900, "st": 7}, {"id": "s3"}])) == 2
    assert do(STAFF2, "select public.link_product('s1p1', %s) r", json.dumps([{"id": "s2"}])) == 0
    r = w.sql("select shop_id, price::int p, stock::int st, src from public.products where src = 's1p1' or id = 's1p1' order by shop_id")
    assert [(x["shop_id"], x["p"], x["st"], x["src"]) for x in r] == [("s1", 9000, None, "s1p1"), ("s2", 9900, 7, "s1p1"), ("s3", 9000, None, "s1p1")]
    # الطلب على نسخة المحل الثاني يوصل للمحل الثاني
    pid = w.sql("select id from public.products where shop_id = 's2' and src = 's1p1'")[0]["id"]
    i, _ = buy(do, "s2", [(pid, 9900, 1)])
    assert notes(w, "shop_id = 's2'")[0]["ref"] == i
    assert do(OWNER, "select public.move_products(array[%s], 's3') r", pid) == 1
    do(V1, "select public.move_products(array['s1p1'], 's3') r", bad="denied")
    # صورة مستعملة ما تنمسح
    w.sql("update public.products set photo = 'shops/s1/used-1' where id = 's1p1'")
    assert do(V1, "select public.free_media(array['shops/s1/used-1','shops/s1/free-1','shops/s2/other-1']) r") == ["shops/s1/free-1"]
    w.sql("update public.products set photo = null where id = 's1p1'")


def test_order_reaches_everyone(do: Do, w: World) -> None:
    i, k = buy(do, sector="trade")
    assert w.sql("select sector from public.orders where id = %s", i)[0]["sector"] == "trade"
    assert notes(w, "shop_id = 's1'")[0]["ref"] == i
    assert notes(w, "shop_id is null and user_id is null")[0]["ref"] == i
    see = "select id from public.orders where id = %s"
    for u, n in ((OWNER, 1), (STAFF, 1), (STAFF2, 0), (V1, 1), (V2, 0), (D1, 0), (OFF, 0), (C2, 0)):
        assert len(do(u, see, i)) == n, u
    tell = "select id from public.notifications where ref = %s and shop_id is null and user_id is null"
    for u, n in ((OWNER, 1), (STAFF, 1), (STAFF2, 0), (V1, 0), (D1, 0)):
        assert len(do(u, tell, i)) == n, u
    do(STAFF2, "select public.set_status(%s,'ok') r", i, bad="denied")
    do(STAFF, "select public.set_status(%s,'cancel','المادة خلصت') r", i)
    mine = do(None, "select public.my_orders(%s) r", k)[0]
    assert (mine["status"], mine["why"]) == ("cancel", "المادة خلصت")
    assert "buyer" not in mine and "memo" not in mine


def test_edit_order(do: Do, w: World) -> None:
    w.sql("update public.products set stock = 10 where id = 's1p2'")
    i, _k = buy(do, items=[("s1p1", 9000, 4), ("s1p2", 8750, 3)], user=C1)
    do(V2, "select public.edit_order(%s, %s) r", i, {"1": 1}, bad="denied")
    do(V1, "select public.edit_order(%s, %s) r", i, {"2": 5}, bad="more")
    do(V1, "select public.edit_order(%s, %s) r", i, {"1": 0, "2": 0}, bad="empty")
    r = do(V1, "select public.edit_order(%s, %s) r", i, {"1": 0, "2": 2})
    fee = w.sql("select fee::int f from public.shops where id='s1'")[0]["f"]
    assert (len(r["items"]), r["total"]) == (1, 17500 + fee)
    assert w.sql("select stock::int s from public.products where id='s1p2'")[0]["s"] == 8
    assert w.sql("select n, qty::int q from public.order_items where order_id=%s", i) == [{"n": 1, "q": 2}]
    assert "عدّل" in notes(w, f"user_id = '{C1}'")[0]["title"]
    do(V1, "select public.set_status(%s,'cancel') r", i)
    assert w.sql("select stock::int s from public.products where id='s1p2'")[0]["s"] == 10


def test_delivery(do: Do, w: World) -> None:
    i, k = buy(do, user=C1)
    total = int(w.sql("select (data->>'total')::numeric t from public.orders where id=%s", i)[0]["t"])
    do(V1, "select public.give_order(%s, %s) r", i, D1, bad="denied")
    do(STAFF, "select public.give_order(%s, %s) r", i, V1, bad="driver")
    do(STAFF, "select public.give_order(%s, %s) r", i, D1)
    assert len(do(D1, "select id from public.orders where id=%s", i)) == 1 and do(D2, "select id from public.orders where id=%s", i) == []
    do(D2, "select public.drive(%s,'ship') r", i, bad="denied")
    do(D1, "select public.drive(%s,'ship') r", i, bad="bad")
    do(V1, "select public.set_status(%s,'ok') r", i)
    do(D1, "select public.drive(%s,'ship') r", i)
    o = do(None, "select public.my_orders(%s) r", k)[0]
    assert (o["status"], o["drv"]["name"]) == ("ship", "سائق أول")
    do(D1, "select public.drive(%s,'back',null,'الزبون ما يرد') r", i)
    assert do(OWNER, "select public.desk() r")["n"]["issue"] >= 1
    do(D1, "select public.drive(%s,'done') r", i, bad="cash")
    do(D1, "select public.drive(%s,'done',1000) r", i, bad="why")
    do(D1, "select public.drive(%s,'done',%s) r", i, total)
    d = next(x for x in do(STAFF, "select public.drivers() r") if x["id"] == D1)
    assert (d["held"], d["out"], d["done"]) == (total, 0, 1)
    do(STAFF, "select public.settle(%s, 1) r", D1, bad="changed")
    do(D1, "select public.settle(%s, %s) r", D1, total, bad="denied")
    assert do(STAFF, "select public.settle(%s, %s) r", D1, total) == total
    assert next(x for x in do(STAFF, "select public.drivers() r") if x["id"] == D1)["held"] == 0
    # سائق موقوف ما يشوف شي
    w.sql("update public.members set active=false where user_id=%s", D1)
    assert do(D1, "select id from public.orders where id=%s", i) == []
    do(D1, "select public.desk() r", bad="denied")
    w.sql("update public.members set active=true where user_id=%s", D1)


def test_support(do: Do, w: World) -> None:
    k, other = secrets.token_hex(32), secrets.token_hex(32)
    i, _ = buy(do, key=k)
    t = do(
        None,
        "select public.open_ticket(%s, %s) r",
        {"name": "زبون", "phone": "0770 111 2222", "topic": "order", "order": i, "body": "وين <script> طلبي؟"},
        k,
    )
    assert w.sql("select order_id from public.tickets where id=%s", t)[0]["order_id"] == i
    # طلب مو ماله ما ينربط
    t2 = do(
        None,
        "select public.open_ticket(%s, %s) r",
        {"name": "غيره", "phone": "07701112223", "topic": "order", "order": i, "body": "رسالة ثانية"},
        other,
    )
    assert w.sql("select order_id from public.tickets where id=%s", t2)[0]["order_id"] is None
    do(None, "select public.say_ticket(%s, 'أهلا', %s) r", t, other, bad="denied")
    do(C2, "select public.say_ticket(%s, 'أهلا') r", t, bad="denied")
    do(STAFF2, "select public.say_ticket(%s, 'أهلا') r", t, bad="denied")
    do(STAFF, "select public.say_ticket(%s, 'طلبك بالطريق') r", t)
    m = do(None, "select public.my_tickets(%s) r", k)[0]
    assert (m["status"], [x["us"] for x in m["msgs"]], m["msgs"][0]["b"]) == ("wait", [False, True], "وين script طلبي؟")
    do(None, "select public.say_ticket(%s, 'شكراً', %s) r", t, k)
    assert do(None, "select public.my_tickets(%s) r", k)[0]["status"] == "open"
    # المحل يراسل الإدارة، والمحل الثاني ما يشوف
    s = do(V1, "select public.open_ticket(%s) r", {"topic": "shop", "body": "أريد أغير اسم المحل"})
    assert len(do(V1, "select id from public.tickets")) == 1 and do(V2, "select id from public.tickets") == []
    assert do(V2, "select id from public.ticket_msgs") == []
    do(STAFF, "select public.set_ticket(%s,'done') r", s)
    do(OWNER, "select buyer from public.tickets", bad="permission denied")
    do(None, "select id from public.tickets", bad="permission denied")
    do(None, "select public.open_ticket(%s, %s) r", {"name": "ز", "phone": "07701112222", "topic": "order", "body": "نص كافي"}, k, bad="name")
    for _ in range(9):
        do(None, "select public.open_ticket(%s, %s) r", {"name": "زبون", "phone": "07701112222", "topic": "other", "body": "نص كافي"}, k)
    do(None, "select public.open_ticket(%s, %s) r", {"name": "زبون", "phone": "07701112222", "topic": "other", "body": "نص كافي"}, k, bad="many")


def test_reports(do: Do) -> None:
    buy(do, sector="serve")
    a, b = date.today() - timedelta(days=6), date.today() + timedelta(days=1)
    r = do(OWNER, "select public.stats(%s,%s) r", a, b)
    assert len(r["days"]) == 8 and r["now"]["n"] >= 1 and any(x["k"] == "serve" for x in r["sectors"]) and "المنصور" in [x["k"] for x in r["areas"]]
    v = do(V1, "select public.stats(%s,%s,'s2') r", a, b)
    assert [x["id"] for x in v["shops"]] == ["s1"] and v["drivers"] is None
    do(STAFF, "select public.stats(%s,%s) r", a, b, bad="denied")
    p = do(STAFF, "select public.people('0770111') r")
    assert p["n"] == 1 and p["rows"][0]["ph"] == "07701110001" and p["rows"][0]["acct"] is True
    assert do(STAFF, "select public.people('%%') r")["n"] == 0


def test_desk_and_log(do: Do) -> None:
    assert set(do(STAFF2, "select public.desk() r")["n"]) == {"low", "hidden", "products", "shops", "demo", "joins"}
    assert do(V1, "select public.desk() r")["shop"]["id"] == "s1"
    assert do(D1, "select public.desk() r")["n"]["out"] == 0
    assert len(do(OWNER, "select act from public.audit")) > 5
    assert do(STAFF, "select act from public.audit") == [] and do(V1, "select act from public.audit") == []
    do(OWNER, "delete from public.audit", bad="permission denied")


def test_site_keys(do: Do) -> None:
    q = "insert into public.site(key,val) values ('home','{}') on conflict (key) do update set val = excluded.val"
    do(OWNER, q)
    for u in (STAFF, V1, C1):
        do(u, q, bad="row-level security")
    do(OWNER, "insert into public.site(key,val) values ('evil','{}')", bad="site_key_check")


def test_push(do: Do, w: World) -> None:
    good = {"endpoint": "https://fcm.googleapis.com/fcm/send/abc", "keys": {"p256dh": "B" * 87, "auth": "a" * 22}}
    do(V1, "select public.push_on(%s) r", good)
    for bad in ("https://evil.example/x", "https://googleapis.com.evil.io/x", "http://fcm.googleapis.com/x", "https://127.0.0.1/x"):
        do(V1, "select public.push_on(%s) r", good | {"endpoint": bad}, bad="bad")
    buy(do)
    key = w.sql("select v from private.conf where k='push_key'")[0]["v"]
    n = w.sql("select id from public.notifications where shop_id='s1' order by id desc limit 1")[0]["id"]
    with psycopg.connect(w.pg, autocommit=True) as c:
        c.execute("set role service_role")
        assert c.execute("select public.srv_push(%s,'wrong')", (n,)).fetchone() == (None,)
        r = c.execute("select public.srv_push(%s,%s)", (n, key)).fetchone()
        assert r and len(r[0]["subs"]) == 1 and r[0]["kind"] == "order"
    w.sql("delete from public.push_subs")


def test_demo(do: Do, w: World) -> None:
    w.sql("insert into public.shops(id,name,demo) values ('dm1','عرض',true),('dm2','عرض عليه طلب',true)")
    w.sql("insert into public.products(id,shop_id,name,dept,price,img) values ('dm2p1','dm2','مادة','tiles',1000,'porc_beige')")
    i, _ = buy(do, "dm2", [("dm2p1", 1000, 1)])
    do(STAFF2, "select public.drop_demo() r", bad="denied")
    assert do(OWNER, "select public.drop_demo() r") == 1
    do(OWNER, "select public.set_status(%s,'cancel') r", i)
    assert do(OWNER, "select public.drop_demo() r") == 1
