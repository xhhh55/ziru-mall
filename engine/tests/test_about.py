"""وصف المنتج: المحل يكتبه، اللوحة القديمة ما تمسحه، وغيره ما يكدر يلمسه."""

import json
from typing import Any

import psycopg
import pytest
from conftest import V1, V2, World


def save(w: World, user: str | None, items: list[dict[str, Any]], shop: str = "s1") -> None:
    with psycopg.connect(w.pg) as c:
        c.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps({"sub": user} if user else {}),))
        c.execute("set local role " + ("authenticated" if user else "anon"))  # type: ignore[arg-type]
        c.execute(
            "select public.save_shop(%s::jsonb)", (json.dumps({"id": shop, "name": "بيت الكاشي", "area": "الكرادة", "fee": 5000, "items": items}),)
        )


def rows(w: World, shop: str = "s1", **more: dict[str, Any]) -> list[dict[str, Any]]:
    """كل مواد المحل مثل ما تطلع من الكتالوج، وفوگاها التعديل."""
    got = w.sql("select public.catalog() as c")[0]["c"]
    items = next(s for s in got["shops"] if s["id"] == shop)["items"]
    return [{**x, "st0": x.get("st"), **more.get(x["id"], {})} for x in items]


def about(w: World, pid: str) -> Any:
    return next((x.get("ab") for x in rows(w) if x["id"] == pid), None)


def test_shop_writes_about(w: World) -> None:
    assert about(w, "s1p1") is None
    save(w, V1, rows(w, s1p1={"ab": "  سيراميك لامع يعكس الضوء.\nسهل التنظيف.  \n"}))
    assert about(w, "s1p1") == "سيراميك لامع يعكس الضوء.\nسهل التنظيف."
    assert about(w, "s1p2") is None


def test_old_panel_keeps_about(w: World) -> None:
    save(w, V1, rows(w, s1p1={"ab": "وصف باقي"}))
    old = [{k: v for k, v in x.items() if k != "ab"} for x in rows(w, s1p1={"p": 9500})]
    save(w, V1, old)
    assert about(w, "s1p1") == "وصف باقي"
    assert w.sql("select price from public.products where id = 's1p1'")[0]["price"] == 9500
    save(w, V1, rows(w, s1p1={"p": 9000, "ab": ""}))
    assert about(w, "s1p1") is None


def test_about_does_not_touch_stock(w: World) -> None:
    seen = rows(w, s1p2={"ab": "كيس 25 كغم"})
    w.sql("update public.products set stock = stock - 1 where id = 's1p2'")
    now = w.sql("select stock from public.products where id = 's1p2'")[0]["stock"]
    save(w, V1, seen)
    assert w.sql("select stock from public.products where id = 's1p2'")[0]["stock"] == now
    w.sql("update public.products set stock = stock + 1, about = '' where id = 's1p2'")


def test_about_limits(w: World) -> None:
    with pytest.raises(psycopg.errors.CheckViolation):
        save(w, V1, rows(w, s1p1={"ab": "ا" * 601}))
    save(w, V1, rows(w, s1p1={"ab": "ا" * 600}))
    save(w, V1, rows(w, s1p1={"ab": ""}))


@pytest.mark.parametrize("user", [V2, None])
def test_others_cannot_write_about(w: World, user: str | None) -> None:
    with pytest.raises((psycopg.errors.RaiseException, psycopg.errors.InsufficientPrivilege)):
        save(w, user, rows(w, s1p1={"ab": "سرقة"}))
    with pytest.raises(psycopg.errors.InsufficientPrivilege), psycopg.connect(w.pg) as c:
        c.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps({"sub": V2}),))
        c.execute("set local role authenticated")
        c.execute("update public.products set about = 'سرقة' where id = 's1p1'")
    assert about(w, "s1p1") is None
