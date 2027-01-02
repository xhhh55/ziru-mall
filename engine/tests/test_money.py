"""الفلوس: الكوبون ينحسب على الخادم، الدفتر يتصفّر من يرجع كلشي، وكل واحد يشوف اللي يخصه بس."""

import json
import secrets
from collections.abc import Callable, Iterator
from typing import Any

import psycopg
import pypdfium2 as pdfium
import pytest
from conftest import C1, OWNER, V1, V2, World, claims, oid
from psycopg.rows import dict_row

STAFF, DRIVER = (f"00000000-0000-0000-0000-0000000000{x}" for x in ("d8", "d9"))
Do = Callable[..., Any]
WEBP = "UklGR" + "iQAAABXRUJQ" + "A" * 140
DAY = "select (now() at time zone 'Asia/Baghdad')::date"


@pytest.fixture
def do(w: World) -> Iterator[Do]:
    w.sql(f"insert into auth.users(id,email) values ('{STAFF}','st8@x.test'),('{DRIVER}','dr9@x.test')")
    w.sql(
        f"insert into public.members(user_id,role,email,name,perms) values ('{STAFF}','staff','st8@x.test','موظف','{{orders,site}}'),('{DRIVER}','driver','dr9@x.test','سائق','{{}}')"
    )
    w.sql("update public.products set stock = 100 where id in ('s1p2','s2p1'); update public.shops set fee = 5000 where id = 's1'")

    def run(user: str | None, q: str, *a: Any, bad: str | None = None) -> Any:
        try:
            with psycopg.connect(w.pg, row_factory=dict_row) as c:
                c.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps(claims(user)),))
                c.execute("set local role " + ("authenticated" if user else "anon"))  # type: ignore[arg-type]
                rows = c.execute(q, list(a)).fetchall()  # type: ignore[arg-type]
        except psycopg.Error as e:
            assert bad and bad in str(e), f"{user} {q}: {e}"
            return None
        assert not bad, f"{user} مفروض ينرفض: {q}"
        return rows[0]["r"] if len(rows) == 1 and list(rows[0]) == ["r"] else rows

    yield run
    w.sql(
        "delete from public.ledger; delete from public.coupons; delete from public.cuts; delete from public.returns; delete from public.site where key in ('rules','legal')"
    )
    w.sql("delete from public.notifications where kind in ('return','money')")
    w.sql(f"delete from auth.users where id in ('{STAFF}','{DRIVER}')")


class Buyer:
    """زبون بجهازه وموبايله"""

    def __init__(self, do: Do) -> None:
        self.do, self.key = do, secrets.token_hex(32)
        self.phone = "07" + "".join(secrets.choice("0123456789") for _ in range(9))

    def place(
        self, shop: str, items: list[tuple[str, int, float]], cp: str = "", off: float = 0, bad: str | None = None, user: str | None = None
    ) -> Any:
        o = {
            "id": oid(),
            "shopId": shop,
            "items": [{"i": i, "p": p, "q": q} for i, p, q in items],
            "cust": {"name": "علي حسين", "phone": self.phone, "addr": "حي الجامعة", "floor": "الأول"},
        }
        if cp:
            o |= {"cp": cp, "off": off}
        return self.do(user, "select public.place_order(%s, %s) r", json.dumps(o), self.key, bad=bad)


def finish(w: World, do: Do, o: str, drive: bool = False, who: str = OWNER) -> None:
    for st in ("ok", "prep", "ship"):
        do(who, "select public.set_status(%s,%s)", o, st)
    if drive:
        do(OWNER, "select public.give_order(%s,%s)", o, DRIVER)
        t = w.sql("select (data->>'total')::numeric t from public.orders where id = %s", o)[0]["t"]
        do(DRIVER, "select public.drive(%s,'done',%s)", o, t)
    else:
        do(who, "select public.set_status(%s,'done')", o)


def bal(w: World, sid: str = "s1") -> int:
    return int(w.sql("select private.bal(%s) b", sid)[0]["b"])


def coupon(do: Do, who: str = OWNER, bad: str | None = None, **c: Any) -> None:
    do(who, "select public.save_coupon(%s)", json.dumps({"new": "true"} | c), bad=bad)


def back(
    do: Do,
    b: Buyer,
    o: str,
    items: list[tuple[int, float]],
    why: str = "broken",
    note: str = "",
    bad: str | None = None,
    pics: list[str] | None = None,
) -> Any:
    r = {"why": why, "note": note, "items": [{"n": n, "q": q} for n, q in items]}
    return do(None, "select public.ask_return(%s,%s,%s,%s) r", o, json.dumps(r), b.key, pics or [], bad=bad)


# ---------- العمولة والدفتر


def test_commission_who_holds_cash(w: World, do: Do) -> None:
    do(V1, "select public.set_cut(null, 5)", bad="denied")
    do(STAFF, "select public.set_cut(null, 5)", bad="denied")
    do(OWNER, "select public.set_cut(null, 51)", bad="cut")
    do(OWNER, "select public.set_cut(null, 10)")
    b = Buyer(do)
    # المحل وصّل بنفسه: الكاش عنده، فيبقى عليه العمولة بس. التوصيل ما عليه عمولة
    o = b.place("s1", [("s1p1", 9000, 10)])["id"]
    finish(w, do, o, who=V1)
    assert bal(w) == -9000
    # سائق المول وصّل: الكاش عند المول، والمحل إله بضاعته ناقص العمولة، وأجرة التوصيل للمول
    o = b.place("s1", [("s1p1", 9000, 10)])["id"]
    finish(w, do, o, drive=True)
    assert bal(w) == -9000 + 81000
    # نسبة خاصة: تنحسب على اللي يوصل بعدها، والقديم ما يتغير
    do(OWNER, "select public.set_cut('s1', 2.5)")
    assert bal(w) == 72000
    o = b.place("s1", [("s1p1", 9000, 10)])["id"]
    finish(w, do, o, who=V1)
    assert bal(w) == 72000 - 2250
    row = w.sql("select pct, cut, held, goods, fee from public.ledger where order_id = %s", o)[0]
    assert (float(row["pct"]), int(row["cut"]), row["held"], int(row["goods"]), int(row["fee"])) == (2.5, 2250, "shop", 90000, 5000)
    # تغيير العامة وصل لكل محل، والخاصة وصلت لمحلها بس
    n = {r["shop_id"]: r["n"] for r in w.sql("select shop_id, count(*) n from public.notifications where kind = 'money' group by 1")}
    assert n == {"s1": 2, "s2": 1, "s3": 1}
    do(OWNER, "select public.set_cut(null, 12)")
    do(OWNER, "select public.set_cut(null, 12)")
    n = {r["shop_id"]: r["n"] for r in w.sql("select shop_id, count(*) n from public.notifications where kind = 'money' group by 1")}
    assert n == {"s1": 2, "s2": 2, "s3": 2}


def test_demo_shop_has_no_ledger(w: World, do: Do) -> None:
    w.sql("update public.shops set demo = true where id = 's3'")
    o = Buyer(do).place("s3", [("s3p1", 100, 5)])["id"]
    finish(w, do, o)
    assert not w.sql("select 1 from public.ledger where order_id = %s", o)
    w.sql("update public.shops set demo = false where id = 's3'")


def test_pay_and_fix(w: World, do: Do) -> None:
    do(OWNER, "select public.set_cut(null, 10)")
    finish(w, do, Buyer(do).place("s1", [("s1p1", 9000, 10)])["id"], who=V1)
    do(V1, "select public.pay_shop('s1', 1000, -9000)", bad="denied")
    do(OWNER, "select public.pay_shop('s1', 1000, -8000)", bad="changed")
    do(OWNER, "select public.pay_shop('s1', 9001, -9000)", bad="pay_sum")
    do(OWNER, "select public.pay_shop('s1', -5, -9000)", bad="pay_sum")
    # المحل دفع جزء من اللي عليه، وبعدها الباقي
    assert int(do(OWNER, "select public.pay_shop('s1', 4000, -9000, 'كاش') r")) == -5000
    assert int(do(OWNER, "select public.pay_shop('s1', 5000, -5000) r")) == 0
    do(OWNER, "select public.fix_shop('s1', 2000, '')", bad="why")
    assert int(do(OWNER, "select public.fix_shop('s1', 2000, 'مادة انكسرت ويا سائقنا') r")) == 2000
    s = do(V1, f"select public.statement(({DAY}), ({DAY})) r")
    assert s["bal"] == 2000 and [x["kind"] for x in s["rows"]] == ["fix", "pay", "pay", "sale"] and s["was"] == 0
    assert s["sum"] | {} == {"n": 1, "goods": 90000, "back": 0, "off": 0, "fee": 5000, "cut": 9000, "pay": -9000, "fix": 2000}
    assert all(x["who"] == "" for x in s["rows"])


def test_money_is_private(w: World, do: Do) -> None:
    finish(w, do, Buyer(do).place("s1", [("s1p1", 9000, 1)])["id"], who=V1)
    for u in (V1, STAFF, DRIVER, C1):
        do(u, "select public.money()", bad="denied")
    # محل يطلب كشف محل ثاني: يرجعله كشفه هو
    assert do(V2, f"select public.statement(({DAY}), ({DAY}), 's1') r")["rows"] == []
    do(STAFF, f"select public.statement(({DAY}), ({DAY}), 's1')", bad="denied")
    for t in ("ledger", "cuts", "coupons", "coupon_uses", "returns", "return_pics"):
        for u in (OWNER, V1, None):
            do(u, f"select * from public.{t}", bad="permission denied")
    m = do(OWNER, "select public.money() r")
    assert {x["id"] for x in m["shops"]} == {"s1", "s2", "s3"} and m["gone"] == []


def test_shop_with_open_account_stays(w: World, do: Do) -> None:
    w.sql(
        "insert into public.shops(id,name,fee) values ('sx','محل مؤقت',0); insert into public.ledger(shop_id,kind,amount,note) values ('sx','fix',500,'تجربة')"
    )
    with pytest.raises(psycopg.Error, match="open"):
        w.sql("select public.srv_drop_shop('sx')")
    w.sql("insert into public.ledger(shop_id,kind,amount,note) values ('sx','fix',-500,'تجربة')")
    w.sql("select public.srv_drop_shop('sx')")
    assert not w.sql("select 1 from public.shops where id = 'sx'")


# ---------- الكوبونات


def test_coupon_math_on_server(w: World, do: Do) -> None:
    coupon(do, code="ZIRU10", kind="pct", val=10, cap=20000, min=50000)
    b = Buyer(do)
    its = [("s1p1", 9000, 10.0)]
    b.place("s1", [("s1p1", 9000, 5)], "ZIRU10", 4500, bad="cp_min")
    b.place("s1", its, "ZIRU10", 50000, bad="cp_none")
    b.place("s1", its, "NOPE", 9000, bad="cp_none")
    o = b.place("s1", its, "ziru10", 9000)
    assert o["total"] == 90000 + 5000 - 9000 and o["cp"] == {"code": "ZIRU10", "kind": "pct", "val": 10, "cap": 20000, "off": 9000}
    # مرة وحدة لكل زبون: لا بنفس الجهاز ولا بجهاز ثاني ونفس الموبايل
    b.place("s1", its, "ZIRU10", 9000, bad="cp_used")
    other = Buyer(do)
    other.phone = b.phone
    other.place("s1", its, "ZIRU10", 9000, bad="cp_used")
    # نفس السلة من محل ثاني: النسبة تمشي على الشحنتين
    assert b.place("s2", [("s2p1", 5000, 20)], "ZIRU10", 10000)["total"] == 100000 + 3000 - 10000
    # السقف، والتدوير لأقرب 250
    assert Buyer(do).place("s1", [("s1p1", 9000, 50)], "ZIRU10", 20000)["cp"]["off"] == 20000
    assert Buyer(do).place("s1", [("s1p2", 8750, 7)], "ZIRU10", 6250)["cp"]["off"] == 6250
    # انلغى الطلب: الكوبون يرجعله
    do(None, "select public.cancel_order(%s,%s)", o["id"], b.key)
    assert b.place("s1", its, "ZIRU10", 9000)["cp"]["off"] == 9000


def test_coupon_on_the_invoice(w: World, do: Do) -> None:
    coupon(do, code="ENG10", kind="pct", val=10)
    b = Buyer(do)
    o = b.place("s1", [("s1p1", 9000, 10)], "ENG10", 9000)["id"]
    do(V1, "select public.set_status(%s,'ok')", o)
    for paper in ("a4", "80"):
        r = w.http.get(f"/v1/shop/orders/{o}/invoice.pdf?paper={paper}", headers=w.head(V1))
        assert r.status_code == 200
        text = pdfium.PdfDocument(r.content)[0].get_textpage().get_text_range()
        # الاستخراج يرجّع الكلمة بترتيب الرسم، فالكود ينقرا «10ENG»
        assert "خصم الكوبون" in text and "ENG" in text and "-9,000" in text and "86,000" in text, text


def test_coupon_rules(w: World, do: Do) -> None:
    for c in ({"code": "A"}, {"code": "فيه عربي"}):
        coupon(do, kind="sum", val=5000, bad="cp_code", **c)
    coupon(do, code="BIG", kind="pct", val=95, bad="check")
    coupon(do, STAFF, code="STAFF1", kind="pct", val=10, bad="denied")
    coupon(do, code="SUM5", kind="sum", val=5000, most=1)
    coupon(do, code="SUM5", kind="sum", val=5000, bad="cp_taken")
    Buyer(do).place("s1", [("s1p1", 9000, 1)], "SUM5", 5000)
    Buyer(do).place("s1", [("s1p1", 9000, 1)], "SUM5", 5000, bad="cp_full")
    do(OWNER, "select public.drop_coupon('SUM5')", bad="cp_live")
    coupon(do, code="OLD1", kind="sum", val=5000, till="2026-01-01")
    coupon(do, code="SOON1", kind="sum", val=5000, **{"from": "2090-01-01"})
    Buyer(do).place("s1", [("s1p1", 9000, 1)], "OLD1", 5000, bad="cp_old")
    Buyer(do).place("s1", [("s1p1", 9000, 1)], "SOON1", 5000, bad="cp_soon")
    # الخصم ما يتجاوز البضاعة، والتوصيل يبقى
    coupon(do, code="SUM50", kind="sum", val=50000)
    assert Buyer(do).place("s1", [("s1p1", 9000, 1)], "SUM50", 9000)["total"] == 5000
    coupon(do, code="FREE1", kind="fee")
    o = Buyer(do).place("s1", [("s1p1", 9000, 1)], "FREE1", 5000)
    assert o["total"] == 9000
    # محل بلا أجرة توصيل: الكوبون ما يفيد
    Buyer(do).place("s3", [("s3p1", 100, 5)], "FREE1", 0, bad="cp_none")
    do(OWNER, "select public.save_coupon(%s)", json.dumps({"code": "FREE1", "live": False}))
    Buyer(do).place("s1", [("s1p1", 9000, 1)], "FREE1", 5000, bad="cp_none")


def test_shop_coupon(w: World, do: Do) -> None:
    coupon(do, V1, code="KASHI5", kind="sum", val=5000, shop="s2")
    c = do(V1, "select public.coupons_list() r")[0]
    assert (c["shop"], c["by"]) == ("s1", "shop")
    assert do(V2, "select public.coupons_list() r") == []
    Buyer(do).place("s2", [("s2p1", 5000, 20)], "KASHI5", 5000, bad="cp_shop")
    do(V2, "select public.save_coupon(%s)", json.dumps({"code": "KASHI5", "val": 250}), bad="denied")
    do(V2, "select public.drop_coupon('KASHI5')", bad="denied")
    # الإدارة توقف كوبون المحل بس، وما تكبّر خصم على حسابه
    do(OWNER, "select public.save_coupon(%s)", json.dumps({"code": "KASHI5", "val": 90000}))
    assert do(V1, "select public.coupons_list() r")[0]["val"] == 5000
    # الخصم على المحل، والعمولة على اللي باعه فعلاً
    do(OWNER, "select public.set_cut(null, 10)")
    finish(w, do, Buyer(do).place("s1", [("s1p1", 9000, 10)], "KASHI5", 5000)["id"], who=V1)
    assert bal(w) == -8500
    # كوبون المول: المول يعوّض المحل
    coupon(do, code="MALL5", kind="sum", val=5000)
    finish(w, do, Buyer(do).place("s1", [("s1p1", 9000, 10)], "MALL5", 5000)["id"], who=V1)
    assert bal(w) == -8500 - 9000 + 5000


def test_check_coupon_guess_limit(w: World, do: Do) -> None:
    coupon(do, code="HELLO", kind="pct", val=5, min=10000, till="2090-01-01")
    k = secrets.token_hex(32)
    r = do(None, "select public.check_coupon(' hello ', %s) r", k)
    assert r == {"code": "HELLO", "kind": "pct", "val": 5, "min": 10000, "till": "2090-01-01"}
    for _ in range(24):
        assert do(None, "select public.check_coupon('GUESS', %s) r", k) == {"e": "cp_none"}
    assert do(None, "select public.check_coupon('HELLO', %s) r", k) == {"e": "many"}


def test_edit_keeps_discount_honest(w: World, do: Do) -> None:
    coupon(do, code="TEN", kind="pct", val=10)
    b = Buyer(do)
    o = b.place("s1", [("s1p1", 9000, 10), ("s1p2", 8750, 4)], "TEN", 12500)
    assert o["total"] == 125000 + 5000 - 12500
    e = do(V1, "select public.edit_order(%s, '{\"1\":5}') r", o["id"])
    assert e["cp"]["off"] == 8000 and e["total"] == 80000 + 5000 - 8000
    assert int(w.sql("select off from public.coupon_uses where order_id = %s", o["id"])[0]["off"]) == 8000


# ---------- المرتجعات


def test_return_full_cycle_zeroes(w: World, do: Do) -> None:
    """أي طريقة توصيل وأي كوبون: إذا رجع كلشي، حساب المحل يرجع صفر"""
    do(OWNER, "select public.set_cut(null, 7)")
    coupon(do, code="MALLC", kind="pct", val=10, each=50)
    coupon(do, V1, code="SHOPC", kind="sum", val=7000, each=50)
    for drive in (False, True):
        for cp, off in (("", 0), ("MALLC", 10750), ("SHOPC", 7000)):
            for payer in ("mall", "shop"):
                b, was = Buyer(do), bal(w)
                stock = w.sql("select stock from public.products where id = 's1p2'")[0]["stock"]
                o = b.place("s1", [("s1p1", 9000, 10), ("s1p2", 8750, 2)], cp, off)["id"]
                finish(w, do, o, drive=drive)
                rid = back(do, b, o, [(1, 10), (2, 2)])["rets"][0]["id"]
                do(OWNER, "select public.judge_return(%s, true)", rid)
                do(OWNER, "select public.close_return(%s,'money',%s,%s,true)", rid, 107500 - off, payer)
                # يبقى فرق واحد بس: إذا اللي رجّع الفلوس مو نفسه اللي مستلم الكاش
                cash = (107500 - off) * ((payer == "shop") - (not drive))
                assert bal(w) - was == cash, (drive, cp, payer)
                r = w.sql("select refund, (select stock from public.products where id = 's1p2') s from public.orders where id = %s", o)[0]
                assert int(r["refund"]) == 107500 - off and r["s"] == stock


def test_return_partial_and_limits(w: World, do: Do) -> None:
    do(OWNER, "select public.set_cut(null, 10)")
    b = Buyer(do)
    o = b.place("s1", [("s1p1", 9000, 10), ("s1p2", 8750, 2)])["id"]
    back(do, b, o, [(1, 2)], bad="ret_late")
    finish(w, do, o, who=V1)
    assert bal(w) == -10750
    for its, e in (([(1, 11)], "ret_more"), ([(3, 1)], "items"), ([(1, 1), (1, 1)], "items"), ([(1, -1)], "items"), ([], "items")):
        back(do, b, o, its, bad=e)
    back(do, Buyer(do), o, [(1, 1)], bad="denied")
    back(do, b, o, [(1, 1)], why="other", bad="why")
    back(do, b, o, [(1, 1)], pics=["AAAA"], bad="pics")
    r = back(do, b, o, [(1, 2)], why="broken", note="وصلت مكسورة", pics=[WEBP])["rets"][0]
    assert r["st"] == "new" and r["items"] == [{"n": 1, "name": "سيراميك جدران 30×60", "u": "م²", "q": 2}]
    back(do, b, o, [(2, 1)], bad="ret_open")
    rid = r["id"]
    assert do(V1, "select public.desk() r")["n"]["rets"] == 1
    do(V2, "select public.judge_return(%s, true)", rid, bad="denied")
    assert do(V2, "select public.return_photos(%s) r", rid) == []
    assert len(do(V1, "select public.return_photos(%s) r", rid)) == 1
    do(V1, "select public.judge_return(%s, false)", rid, bad="why")
    do(V1, "select public.close_return(%s,'money',18000)", rid, bad="late")
    do(V1, "select public.judge_return(%s, false, 'انكسرت عند الزبون')", rid)
    do(V1, "select public.judge_return(%s, true)", rid, bad="late")
    # الإدارة تقلب الرفض
    do(OWNER, "select public.judge_return(%s, true)", rid)
    do(V1, "select public.close_return(%s,'money',23001)", rid, bad="ret_sum")
    do(V1, "select public.close_return(%s,'money',17000)", rid, bad="why")
    # المحل يرجّع من جيبه مهما كتب، والتوصيل وياها
    do(V1, "select public.close_return(%s,'money',23000,'mall',false)", rid)
    row = w.sql("select held, amount, goods, cut, fee from public.ledger where return_id = %s", rid)[0]
    assert (row["held"], int(row["amount"]), int(row["goods"]), int(row["cut"]), int(row["fee"])) == ("shop", 1800, -18000, -1800, -5000)
    assert bal(w) == -10750 + 1800
    # أجرة التوصيل ما ترجع مرتين، والكمية الراجعة ما ترجع مرة ثانية
    back(do, b, o, [(1, 9)], bad="ret_more")
    rid = back(do, b, o, [(1, 8)])["rets"][1]["id"]
    do(OWNER, "select public.judge_return(%s, true)", rid)
    do(OWNER, "select public.close_return(%s,'money',72001,'mall')", rid, bad="ret_sum")
    do(None, "select public.stop_return(%s,%s)", rid, b.key)
    do(OWNER, "select public.close_return(%s,'money',72000,'mall')", rid, bad="late")
    s = do(OWNER, f"select public.stats(({DAY}), ({DAY}), 's1') r")
    assert s["refund"]["v"] >= 23000


def test_return_window(w: World, do: Do) -> None:
    b = Buyer(do)
    o = b.place("s1", [("s1p1", 9000, 10)])["id"]
    finish(w, do, o)
    # تغيير الرأي ما ينفتح لحد ما صاحب المول يثبّت مدته
    back(do, b, o, [(1, 1)], why="mind", bad="ret_late")
    do(STAFF, "insert into public.site values ('rules','{\"back\":3,\"fault\":7}') returning 1", bad="row-level security")
    do(OWNER, "insert into public.site values ('rules','{\"back\":3,\"fault\":7}') returning 1")
    assert do(OWNER, "select public.opening() r")["rules"] is True
    age = "update public.orders set hist = (select jsonb_agg(jsonb_set(h,'{t}',to_jsonb((h->>'t')::numeric - %s * 86400000))) from jsonb_array_elements(hist) h) where id = %s"
    w.sql(age, 4, o)
    back(do, b, o, [(1, 1)], why="mind", bad="ret_late")
    # العيب مدته أطول، وتخلص باليوم اللي كتبه صاحب المول
    rid = back(do, b, o, [(1, 1)])["rets"][0]["id"]
    do(None, "select public.stop_return(%s,%s)", rid, b.key)
    w.sql(age, 4, o)
    back(do, b, o, [(1, 1)], bad="ret_late")
    # بلا مدة مكتوبة: العيب يبقى مفتوح شهر
    w.sql("delete from public.site where key = 'rules'")
    back(do, b, o, [(1, 1)])


def test_flip_refusal_waits_for_the_open_one(w: World, do: Do) -> None:
    b = Buyer(do)
    o = b.place("s1", [("s1p1", 9000, 4)])["id"]
    finish(w, do, o)
    old = back(do, b, o, [(1, 1)])["rets"][0]["id"]
    do(V1, "select public.judge_return(%s, false, 'مستعملة')", old)
    do(V1, "select public.judge_return(%s, true)", old, bad="late")
    new = back(do, b, o, [(1, 2)])["rets"][1]["id"]
    do(OWNER, "select public.judge_return(%s, true)", old, bad="ret_open")
    do(None, "select public.stop_return(%s,%s)", new, b.key)
    do(OWNER, "select public.judge_return(%s, true, 'للزبون حق')", old)


def test_swap_and_staff_return(w: World, do: Do) -> None:
    do(OWNER, "select public.set_cut(null, 10)")
    b = Buyer(do)
    o = b.place("s1", [("s1p2", 8750, 4)])["id"]
    finish(w, do, o, drive=True)
    was, st = bal(w), w.sql("select stock from public.products where id = 's1p2'")[0]["stock"]
    do(V2, "select public.add_return(%s,%s)", o, json.dumps({"items": [{"n": 1, "q": 1}]}), bad="denied")
    rid = do(V1, "select public.add_return(%s,%s) r", o, json.dumps({"why": "broken", "items": [{"n": 1, "q": 1}]}))
    do(V1, "select public.close_return(%s,'swap')", rid)
    # تبديل: طلعت وحدة من المخزون، والفلوس والحساب ما يتغيرون
    assert bal(w) == was and w.sql("select stock from public.products where id = 's1p2'")[0]["stock"] == st - 1
    # وبعد التبديل يكدر يرجّعها بفلوس
    rid = do(STAFF, "select public.add_return(%s,%s) r", o, json.dumps({"why": "broken", "items": [{"n": 1, "q": 4}]}))
    assert do(STAFF, "select public.returns_list('open') r")[0]["sum"] == {"goods": 35000, "part": 0, "net": 35000, "fee": 5000}
    do(STAFF, "select public.close_return(%s,'money',35000,'mall',true)", rid)
    assert bal(w) == was - 31500


def test_customer_cancels_until_prep(w: World, do: Do) -> None:
    b = Buyer(do)
    o = b.place("s1", [("s1p1", 9000, 1)])["id"]
    do(V1, "select public.set_status(%s,'ok')", o)
    assert do(None, "select public.cancel_order(%s,%s) r", o, b.key)["status"] == "cancel"
    o = b.place("s1", [("s1p1", 9000, 1)])["id"]
    for st in ("ok", "prep"):
        do(V1, "select public.set_status(%s,%s)", o, st)
    do(None, "select public.cancel_order(%s,%s)", o, b.key, bad="late")


def test_site_rules_owner_only(w: World, do: Do) -> None:
    do(OWNER, 'insert into public.site values (\'legal\',\'{"terms":{"own":"نص"}}\') returning 1')
    assert do(STAFF, "update public.site set val = '{}' where key = 'legal' returning 1") == []
    assert do(None, "select val from public.site where key = 'legal'")[0]["val"] == {"terms": {"own": "نص"}}
    assert "legal" not in do(None, "select public.catalog(0) r")["site"]
    assert set(do(OWNER, "select public.export_all() r")["tables"]) >= {f"public.{t}" for t in ("coupons", "returns", "ledger", "cuts")}


def test_old_photos_are_swept(w: World, do: Do) -> None:
    """وعد صفحة الخصوصية: صور المرتجعات تنمسح بعد 90 يوم، والمرتجع نفسه يبقى"""
    b = Buyer(do)
    o = b.place("s1", [("s1p1", 9000, 2)])["id"]
    finish(w, do, o)
    back(do, b, o, [(1, 1)], pics=[WEBP])
    w.sql("update public.returns set created_at = now() - interval '91 days'")
    Buyer(do).place("s1", [("s1p1", 9000, 1)])
    assert w.sql("select count(*) n from public.return_pics")[0]["n"] == 1, "مرة بالساعة بالكثير"
    w.sql("update private.conf set v = '0' where k = 'swept'")
    Buyer(do).place("s1", [("s1p1", 9000, 1)])
    assert w.sql("select (select count(*) from public.return_pics) p, (select count(*) from public.returns) r")[0] == {"p": 0, "r": 1}
