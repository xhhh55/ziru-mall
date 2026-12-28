import secrets
from concurrent.futures import ThreadPoolExecutor

from conftest import C1, C2, V1, World, oid


def test_catalog_etag(w: World) -> None:
    r = w.http.get("/v1/catalog")
    assert r.status_code == 200
    d = r.json()
    assert {s["id"] for s in d["shops"]} == {"s1", "s2", "s3"}
    again = w.http.get("/v1/catalog", headers={"if-none-match": r.headers["etag"]})
    assert again.status_code == 304
    assert not again.content
    w.sql("update public.products set price = 9000 where id = 's1p1'")
    fresh = w.http.get("/v1/catalog", headers={"if-none-match": r.headers["etag"]})
    assert fresh.status_code == 200
    assert fresh.json()["v"] > d["v"]


def test_two_shops_one_checkout(w: World) -> None:
    got = w.place(("s1", [("s1p1", 9000, 12.5)]), ("s2", [("s2p1", 5000, 4)]), user=C1)
    by = {o["shopId"]: o for o in got}
    assert by["s1"]["total"] == 9000 * 12.5 + 5000
    assert by["s2"]["total"] == 23000
    assert by["s1"]["status"] == "new"
    mine = w.http.get("/v1/orders", headers=w.head(C1)).json()["orders"]
    assert {o["id"] for o in got} <= {o["id"] for o in mine}


def test_all_or_nothing(w: World) -> None:
    """محل واحد خلصت بضاعته: ولا طلب ينكتب، والمخزون يرجع مثل ما كان."""
    before = w.sql("select stock from public.products where id = 's1p2'")[0]["stock"]
    b = w.body(("s1", [("s1p2", 8750, 2)]), ("s2", [("s2p2", 2500, 1)]))
    r = w.http.post("/v1/checkout", json=b, headers=w.head(device="e" * 64))
    assert (r.status_code, r.json()["error"]) == (409, "stock")
    assert w.sql("select stock from public.products where id = 's1p2'")[0]["stock"] == before
    assert w.sql("select count(*) as n from public.orders where id = any(%s)", [o["id"] for o in b["orders"]])[0]["n"] == 0


def test_client_price_is_never_trusted(w: World) -> None:
    r = w.http.post("/v1/checkout", json=w.body(("s1", [("s1p1", 1, 1)])), headers=w.head(device="e" * 64))
    assert (r.status_code, r.json()["error"]) == (409, "price")


def test_item_of_other_shop(w: World) -> None:
    r = w.http.post("/v1/checkout", json=w.body(("s1", [("s2p1", 5000, 1)])), headers=w.head(device="e" * 64))
    assert r.json()["error"] == "price"


def test_retry_is_idempotent(w: World) -> None:
    b, h = w.body(("s1", [("s1p2", 8750, 1)])), w.head(device="f" * 64)
    before = w.sql("select stock from public.products where id = 's1p2'")[0]["stock"]
    with ThreadPoolExecutor(6) as ex:
        rs = list(ex.map(lambda _: w.http.post("/v1/checkout", json=b, headers=h), range(6)))
    assert {r.status_code for r in rs} == {201}
    assert w.sql("select stock from public.products where id = 's1p2'")[0]["stock"] == before - 1
    # نفس الرقم من جهاز ثاني ينرفض
    r = w.http.post("/v1/checkout", json=b, headers=w.head(device="9" * 64))
    assert r.json()["error"] == "taken"


def test_last_pieces_never_oversell(w: World) -> None:
    """خمس قطع باقية و30 زبون بنفس اللحظة: خمسة بس ياخذون."""
    w.sql("update public.products set stock = 5 where id = 's1p3'")

    def buy(_: int) -> int:
        return w.http.post("/v1/checkout", json=w.body(("s1", [("s1p3", 1000, 1)])), headers=w.head(device=secrets.token_hex(32))).status_code

    with ThreadPoolExecutor(12) as ex:
        codes = list(ex.map(buy, range(30)))
    assert codes.count(201) == 5, codes
    assert w.sql("select stock from public.products where id = 's1p3'")[0]["stock"] == 0


def test_cancel_returns_stock(w: World) -> None:
    before = w.sql("select stock from public.products where id = 's2p1'")[0]["stock"]
    o = w.place(("s2", [("s2p1", 5000, 7)]), user=C1)[0]
    r = w.http.post(f"/v1/orders/{o['id']}/cancel", headers=w.head(C1))
    assert r.json()["status"] == "cancel"
    assert w.sql("select stock from public.products where id = 's2p1'")[0]["stock"] == before
    assert w.http.post(f"/v1/orders/{o['id']}/cancel", headers=w.head(C1)).json()["error"] == "late"


def test_customer_sees_only_own(w: World) -> None:
    o = w.place(("s1", [("s1p1", 9000, 1)]), user=C1)[0]
    assert o["id"] not in {x["id"] for x in w.http.get("/v1/orders", headers=w.head(C2)).json()["orders"]}
    assert w.http.post(f"/v1/orders/{o['id']}/cancel", headers=w.head(C2)).status_code == 409
    assert w.http.get(f"/v1/orders/{o['id']}/invoice.pdf", headers=w.head(C2)).status_code == 404
    assert w.http.get("/v1/orders").status_code == 401


def test_review_only_after_delivery(w: World) -> None:
    dev = secrets.token_hex(32)
    o = w.place(("s1", [("s1p1", 9000, 1)]), device=dev)[0]
    url, b = f"/v1/orders/{o['id']}/reviews", {"item": "s1p1", "stars": 5, "text": "زين <script>"}
    assert w.http.post(url, json=b, headers=w.head(device=dev)).status_code == 403
    for st in ("ok", "ship", "done"):
        assert w.http.post(f"/v1/shop/orders/{o['id']}/status", json={"status": st}, headers=w.head(V1)).status_code == 200
    assert w.http.post(url, json=b, headers=w.head(device=dev)).status_code == 204
    assert w.http.post(url, json=b, headers=w.head(device=dev)).json()["error"] == "twice"
    assert "<" not in w.sql("select body from public.reviews where order_id = %s", o["id"])[0]["body"]


def test_bad_bodies(w: World) -> None:
    h = w.head(device="e" * 64)
    good = w.body(("s1", [("s1p1", 9000, 1)]))
    twice = w.body(("s1", [("s1p1", 9000, 1)]), ("s1", [("s1p1", 9000, 1)]))
    cases = [
        {**good, "admin": True}, {**good, "orders": []}, twice, {**good, "cust": {**good["cust"], "phone": "123"}},
        {**good, "orders": [{**good["orders"][0], "id": "abc"}]}, {**good, "orders": [{**good["orders"][0], "items": [{"i": "s1p1", "p": 9000, "q": -1}]}]},
        {**good, "orders": [{**good["orders"][0], "items": [{"i": "s1p1", "p": 9000, "q": "NaN"}]}]}, {**good, "orders": [{**good["orders"][0], "items": [{"i": "s1p1", "p": 9000, "q": 1.23456}]}]},
        {**good, "orders": [{**good["orders"][0], "shop": "s1'; drop table orders;--"}]},
    ]  # fmt: skip
    for c in cases:
        r = w.http.post("/v1/checkout", json=c, headers=h)
        assert r.status_code == 422, r.text
        assert "fields" in r.json()
    assert w.http.post("/v1/checkout", content=b"{", headers=h | {"content-type": "application/json"}).status_code == 422
    assert w.http.post("/v1/checkout", json=good).status_code == 422
    assert w.http.post("/v1/checkout", json={**good, "orders": [{**good["orders"][0], "id": oid(), "shop": "nope"}]}, headers=h).status_code == 404
