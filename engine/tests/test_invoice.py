import csv
import io
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from typing import Any

import pypdfium2 as pdfium
import pytest
from conftest import C1, OWNER, V1, V2, World

from ziru import invoice as inv


def accepted(w: World, *items: tuple[str, int, float], user: str = C1) -> dict[str, Any]:
    o = w.place(("s1", list(items) or [("s1p1", 9000, 1)]), user=user)[0]
    r = w.http.post(f"/v1/shop/orders/{o['id']}/status", json={"status": "ok"}, headers=w.head(V1))
    assert r.status_code == 200
    return r.json()


def test_not_before_acceptance(w: World) -> None:
    o = w.place(("s1", [("s1p1", 9000, 1)]), user=C1)[0]
    assert w.http.get(f"/v1/shop/orders/{o['id']}/invoice.pdf", headers=w.head(V1)).json()["error"] == "early"
    assert w.http.post(f"/v1/shop/orders/{o['id']}/print", json={}, headers=w.head(V1)).status_code == 409


def test_numbers_have_no_gap_or_repeat(w: World) -> None:
    """عشر فواتير وكل وحدة تنطلب ست مرات بنفس اللحظة: عشر أرقام ورا بعض بالضبط."""
    ids = [accepted(w)["id"] for _ in range(10)]
    start = w.sql("select coalesce(max(n),0) as n from engine.invoices where shop_id = 's1'")[0]["n"]
    with ThreadPoolExecutor(12) as ex:
        rs = list(ex.map(lambda i: w.http.get(f"/v1/shop/orders/{i}/invoice.pdf?paper=80", headers=w.head(V1)), ids * 6))
    assert {r.status_code for r in rs} == {200}
    got = sorted(x["n"] for x in w.sql("select n from engine.invoices where order_id = any(%s)", ids))
    assert got == list(range(start + 1, start + 11))


def test_pdf_and_customer_copy(w: World) -> None:
    o = accepted(w, ("s1p1", 9000, 12.5))
    for paper in ("a4", "80", "58"):
        r = w.http.get(f"/v1/orders/{o['id']}/invoice.pdf?paper={paper}", headers=w.head(C1))
        assert r.headers["content-type"] == "application/pdf"
        assert r.content.startswith(b"%PDF-")
        assert r.headers["cache-control"] == "no-store"
    assert w.http.get(f"/v1/orders/{o['id']}/invoice.pdf?paper=../../x", headers=w.head(C1)).status_code == 422


def test_invoice_is_frozen(w: World) -> None:
    """المحل غيّر اسمه بعد ما طلعت الفاتورة: الفاتورة تبقى مثل ما صدرت."""
    o = accepted(w)
    w.http.get(f"/v1/shop/orders/{o['id']}/invoice.pdf", headers=w.head(V1))
    w.sql("update public.shops set name = 'اسم ثاني' where id = 's1'")
    try:
        w.http.get(f"/v1/shop/orders/{o['id']}/invoice.pdf", headers=w.head(V1))
        assert w.sql("select doc->'shop'->>'name' as n from engine.invoices where order_id = %s", o["id"])[0]["n"] == "بيت الكاشي"
    finally:
        w.sql("update public.shops set name = 'بيت الكاشي' where id = 's1'")


def test_qr_page(w: World) -> None:
    o = accepted(w)
    w.http.get(f"/v1/shop/orders/{o['id']}/invoice.pdf", headers=w.head(V1))
    r = w.sql("select shop_id, year, n from engine.invoices where order_id = %s", o["id"])[0]
    code = inv.stamp(b"k" * 40, o["id"], r["shop_id"], r["year"], r["n"])
    ok = w.http.get(f"/v/{o['id']}-{code}")
    assert ok.status_code == 200
    assert "الفاتورة صحيحة" in ok.text
    assert inv.number(r["year"], r["n"]) in ok.text
    # بلا أي معلومة عن الزبون
    for private in (o["cust"]["name"], o["cust"]["phone"], o["cust"]["addr"], o["id"]):
        assert private not in ok.text
    for bad in (f"{o['id']}-{'A' * 24}", o["id"], f"{o['id']}-", "x", f"{o['id']}-{code[:-1]}", "<script>alert(1)</script>", f"{o['id']}-{code}é"):
        b = w.http.get(f"/v/{bad}")
        assert b.status_code == 404
        assert "<script" not in b.text
    w.http.post(f"/v1/shop/orders/{o['id']}/status", json={"status": "cancel"}, headers=w.head(V1))
    assert "الفاتورة ملغاة" in w.http.get(f"/v/{o['id']}-{code}").text


def test_statement(w: World) -> None:
    dev = "a1" * 32
    o = w.place(("s2", [("s2p1", 5000, 3)]), device=dev)[0]
    b = w.body(("s2", [("s2p1", 5000, 1)]), name='=HYPERLINK("http://evil","x")')
    assert w.http.post("/v1/checkout", json=b, headers=w.head(device=dev)).status_code == 201
    for i in (o["id"], b["orders"][0]["id"]):
        for st in ("ok", "done"):
            w.http.post(f"/v1/shop/orders/{i}/status", json={"status": st}, headers=w.head(V2))
    q = {"since": "2020-01-01", "until": "2020-12-31"}
    assert w.http.get("/v1/shop/statement", params=q, headers=w.head(V2)).json()["orders"] == 0
    day = w.sql("select (now() at time zone 'Asia/Baghdad')::date::text as d")[0]["d"]
    q = {"since": day, "until": day}
    d = w.http.get("/v1/shop/statement", params=q, headers=w.head(V2)).json()
    assert (d["orders"], d["goods"], d["fee"], d["total"]) == (2, 20000, 6000, 26000)
    r = w.http.get("/v1/shop/statement", params=q | {"format": "csv"}, headers=w.head(V2))
    rows = list(csv.reader(io.StringIO(r.content.decode("utf-8-sig"))))
    assert rows[-1][-1] == "26000"
    # اسم الزبون ما يصير معادلة بإكسل
    assert all(not c.startswith("=") for row in rows for c in row)
    assert w.http.get("/v1/shop/statement", params={"since": "2026-05-01", "until": "2026-01-01"}, headers=w.head(V2)).status_code == 422


@pytest.mark.parametrize(("who", "path"), [(V1, "/v1/shop/events"), (OWNER, "/v1/admin/events"), (C1, "/v1/events")])
def test_live_events(w: World, who: str, path: str) -> None:
    got: list[str] = []
    ready, done = threading.Event(), threading.Event()

    def read() -> None:
        with w.http.stream("GET", path, headers=w.head(who)) as r:
            assert r.headers["content-type"].startswith("text/event-stream")
            for line in r.iter_lines():
                ready.set()
                if line.startswith("data:"):
                    got.append(line)
                    if '"ok"' in line:
                        done.set()
                        return

    t = threading.Thread(target=read, daemon=True)
    t.start()
    assert ready.wait(5)
    t0 = time.monotonic()
    o = accepted(w)
    assert done.wait(5)
    assert time.monotonic() - t0 < 2
    assert o["id"] in got[-1]
    assert o["cust"]["phone"] not in "".join(got)


def test_too_many_screens(w: World) -> None:
    streams = [w.http.stream("GET", "/v1/shop/events", headers=w.head(V2)) for _ in range(8)]
    for s in streams:
        assert s.__enter__().status_code == 200
    try:
        with w.http.stream("GET", "/v1/shop/events", headers=w.head(V2)) as r:
            assert r.status_code == 429
    finally:
        for s in streams:
            s.__exit__(None, None, None)
    # بعد ما تنسد الشاشات القديمة يرجع المكان
    end = time.monotonic() + 25
    while time.monotonic() < end:
        with w.http.stream("GET", "/v1/shop/events", headers=w.head(V2)) as r:
            if r.status_code == 200:
                return
        time.sleep(0.5)
    raise AssertionError("مكان الشاشات ما رجع")


def _doc(n: int, name: str = "سيراميك") -> inv.Doc:
    it = [{"n": f"{name} {i}", "u": "م²", "p": 9000, "q": Decimal("1.5"), "r": "الحمام"} for i in range(n)]
    return inv.Doc.model_validate({"id": "ABCDEFGH", "created": 1798459200000, "shop": {"name": "محل"}, "cust": {"name": "زبون", "phone": "07701234567", "addr": "بغداد"}, "items": it, "fee": 5000, "total": 13500 * n + 5000})  # fmt: skip


def test_hundred_lines_fit() -> None:
    d = _doc(100, "بورسلين اسباني مستورد مقاس كبير سطح مطفي ضد الزلگ للحمامات والمطابخ")
    pages = len(pdfium.PdfDocument(inv.a4(d, title="فاتورة 2026/000001", link="https://a.b/v/x", void=False)))
    assert 5 <= pages <= 12
    im = inv.raster(inv.strip(d, 80, "invoice", title="فاتورة 2026/000001", link="https://a.b/v/x"), 80)
    assert im.width == 576
    # ما انقص شي: الورقة أطول من مية سطر بكثير
    assert im.height > 100 * 80


def test_endless_word_stays_on_paper() -> None:
    d = _doc(1, "م" * 400)
    im = inv.raster(inv.strip(d, 58, "invoice", title="فاتورة 2026/000001"), 58).convert("L")
    # أول وآخر عمودين فارغين: ماكو حرف طلع من الورقة
    assert min(im.crop((0, 0, 4, im.height)).get_flattened_data()) == 255
    assert min(im.crop((im.width - 4, 0, im.width, im.height)).get_flattened_data()) == 255


def test_direction_tricks_are_removed() -> None:
    assert inv.clean("علي\u202e0077\u2069\x00\n") == "علي 0077"
    assert inv.money(Decimal("3163.5")) == "3,163.5"
    assert inv.money(0) == "0"
    assert inv.moment(1798459200000).startswith("28 كانون الأول 2026، 3:00 مساءً")


def test_escpos_dots_match_picture() -> None:
    im = inv.raster(inv.trial("كاونتر", 58), 58)
    b = inv.escpos(im)
    assert im.width == 384
    dots = sum(1 for v in im.convert("L").get_flattened_data() if v == 0)
    out, i = 0, 2
    while b[i : i + 4] == b"\x1dv0\x00":
        wb, h = int.from_bytes(b[i + 4 : i + 6], "little"), int.from_bytes(b[i + 6 : i + 8], "little")
        out += sum(x.bit_count() for x in b[i + 8 : i + 8 + wb * h])
        i += 8 + wb * h
    assert out == dots > 1000


def _seen(text: str) -> str:
    """ترتيب الحروف مثل ما تبين على الورقة من اليسار لليمين."""
    p = inv.Sheet(200, 60, 5)
    p.add_page()
    p.font(12)
    p.text_block(inv.clean(text), 5, 190, 6)
    page = pdfium.PdfDocument(p.finish())[0].get_textpage()
    n = page.count_chars()
    at = sorted((page.get_charbox(i)[0], page.get_text_range(i, 1)) for i in range(n))
    return "".join(c for _, c in at if c.isdigit())


@pytest.mark.parametrize(
    ("wrote", "shown"),
    [
        ("الكرادة، 0770 123 4567", "07701234567"),
        ("اتصل على 0770-123-4567 قبل", "07701234567"),
        ("+964 770 123 4567 موبايل", "07701234567"),
        ("واتساب 00964 0770 123 4567", "07701234567"),
        ("07701234567", "07701234567"),
    ],
)
def test_phone_reads_in_order(wrote: str, shown: str) -> None:
    assert _seen(wrote) == shown


def test_two_phones_stay_two() -> None:
    assert _seen("07701234567 07801234568") in {"0770123456707801234568", "0780123456807701234567"}
    assert inv.clean("محلة 635 زقاق 12 دار 7") == "محلة 635 زقاق 12 دار 7"
