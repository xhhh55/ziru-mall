"""يرجّع نسخة احتياطية كاملة لقاعدة جديدة فارغة.

1. سوي مشروع Supabase جديد، وطبّق عليه ملفات هذا المجلد بالترتيب.
2. من مجلد engine: uv run python ../db/restore.py 2027-01-02.json.gz "postgresql://postgres:...@.../postgres"

الحسابات ترجع بلا كلمات سر لأنها ما تنحفظ بالنسخة: صاحب المول يدخل برابط reset، ويطلّع للمحلات والفريق كلمات سر جديدة.
صور البضاعة بمخزن الملفات مو بالنسخة. القاعدة لازم تكون فارغة، وإلا يوگف بلا ما يلمس شي.
"""

import gzip
import json
import re
import sys
from pathlib import Path
from typing import Any

import psycopg
from psycopg import sql
from psycopg.types.json import Jsonb


def read(path: str) -> dict[str, Any]:
    raw = Path(path).read_bytes()
    d = json.loads(gzip.decompress(raw) if raw[:2] == b"\x1f\x8b" else raw)
    if d.get("app") != "ziru-mall" or d.get("v") != 1:
        raise SystemExit("هذا مو ملف نسخة ZIRU MALL")
    return d


def name(t: str) -> sql.Identifier:
    if not re.fullmatch(r"[a-z]+\.[a-z_]+", t):
        raise SystemExit(f"اسم جدول غريب: {t}")
    return sql.Identifier(*t.split("."))


def columns(c: psycopg.Connection[Any], t: str) -> list[str]:
    q = "select attname from pg_attribute where attrelid = %s::regclass and attnum > 0 and not attisdropped and attgenerated = ''"
    return [r[0] for r in c.execute(q, (t,)).fetchall()]


def users(c: psycopg.Connection[Any], rows: list[dict[str, Any]]) -> None:
    """الحقول اللي يحتاجها خادم الدخول. النصوص الفارغة لازم تكون '' مو null"""
    have = set(columns(c, "auth.users"))
    for u in rows:
        meta = {"provider": "email", "providers": ["email"]}
        v: dict[str, Any] = {"id": u["id"], "email": u["email"], "created_at": u["created_at"], "updated_at": u["created_at"]}
        v |= {"instance_id": "00000000-0000-0000-0000-000000000000", "aud": "authenticated", "role": "authenticated", "encrypted_password": ""}
        v |= {"email_confirmed_at": u["created_at"], "raw_app_meta_data": Jsonb(meta), "raw_user_meta_data": Jsonb(u.get("meta") or {})}
        v |= dict.fromkeys(("confirmation_token", "recovery_token", "email_change_token_new", "email_change"), "")
        v = {k: x for k, x in v.items() if k in have and x is not None}
        cols, vals = sql.SQL(",").join(map(sql.Identifier, v)), sql.SQL(",").join(sql.Placeholder() * len(v))
        c.execute(sql.SQL("insert into auth.users({}) values ({})").format(cols, vals), list(v.values()))
    if c.execute("select to_regclass('auth.identities')").fetchone() != (None,):
        c.execute("""insert into auth.identities(provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
            select id::text, id, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), 'email', now(), now(), now() from auth.users where email is not null""")


def restore(path: str, url: str) -> dict[str, int]:
    d = read(path)
    t: dict[str, list[dict[str, Any]]] = d["tables"]
    done: dict[str, int] = {}
    # عملية وحدة: يا ترجع كلها يا ما يتغير شي
    with psycopg.connect(url) as c:
        for k in ("auth.users", "public.shops", "public.orders", "public.members"):
            if c.execute(sql.SQL("select exists (select 1 from {})").format(name(k))).fetchone() != (False,):
                raise SystemExit(f"القاعدة مو فارغة ({k} بيه صفوف). الاسترجاع لقاعدة جديدة بس")
        # القوادح توگف: الأرصدة والمخزون والإشعارات محسوبة بالنسخة، ما تنحسب مرتين
        c.execute("set local session_replication_role = replica")
        users(c, t["auth.users"])
        done["auth.users"] = len(t["auth.users"])
        for k, rows in t.items():
            if k == "auth.users":
                continue
            # site وcuts وأمثالها تنزل وياها قيم أولية من الترقيات
            c.execute(sql.SQL("delete from {}").format(name(k)))
            cols = [x for x in columns(c, k) if not rows or x in rows[0]]
            ids = sql.SQL(",").join(map(sql.Identifier, cols))
            q = sql.SQL("insert into {t}({c}) overriding system value select {c} from jsonb_populate_recordset(null::{t}, %s)").format(
                t=name(k), c=ids
            )
            for i in range(0, len(rows), 2000):
                c.execute(q, (Jsonb(rows[i : i + 2000]),))
            n = c.execute(sql.SQL("select count(*) from {}").format(name(k))).fetchone()
            if n != (d["n"][k],):
                raise SystemExit(f"{k}: بالملف {d['n'][k]} ونزل {n}")
            done[k] = len(rows)
            # العدّادات تكمل من آخر رقم
            for col, seq in c.execute(
                "select attname, pg_get_serial_sequence(%s, attname) from pg_attribute where attrelid = %s::regclass and attnum > 0 and not attisdropped",
                (k, k),
            ).fetchall():
                if seq:
                    c.execute(
                        sql.SQL("select setval(%s, greatest((select coalesce(max({}), 0) from {}), 1))").format(sql.Identifier(col), name(k)), (seq,)
                    )
        # القوادح كانت واگفة، فالربط بين الجداول ينفحص هنا
        for tbl, con in c.execute(
            "select conrelid::regclass::text, conname from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace"
        ).fetchall():
            broken(c, tbl, con)
    return done


def broken(c: psycopg.Connection[Any], tbl: str, con: str) -> None:
    row = c.execute(
        """select f.confrelid::regclass::text, array_agg(a.attname order by k.i), array_agg(b.attname order by k.i) from pg_constraint f
        cross join lateral unnest(f.conkey, f.confkey) with ordinality k(x, y, i) join pg_attribute a on a.attrelid = f.conrelid and a.attnum = k.x
        join pg_attribute b on b.attrelid = f.confrelid and b.attnum = k.y where f.conname = %s and f.conrelid = %s::regclass group by 1""",
        (con, tbl),
    ).fetchone()
    if row is None:
        raise SystemExit(f"{con}: ربط غريب")
    to, mine, theirs = row
    ref = sql.Identifier(*to.split("."))
    on = sql.SQL(" and ").join(sql.SQL("p.{} = x.{}").format(sql.Identifier(b), sql.Identifier(a)) for a, b in zip(mine, theirs, strict=True))
    full = sql.SQL(" and ").join(sql.SQL("x.{} is not null").format(sql.Identifier(a)) for a in mine)
    q = sql.SQL("select count(*) from {} x where {} and not exists (select 1 from {} p where {})").format(
        sql.Identifier(*tbl.split(".")), full, ref, on
    )
    n = c.execute(q).fetchone()
    if n != (0,):
        raise SystemExit(f"{tbl}: {n} صف مربوط بشي ما موجود ({con})")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    for k, v in restore(sys.argv[1], sys.argv[2]).items():
        print(f"{k:24} {v}")
    print("رجعت كاملة. الخطوة الجاية: رابط reset لصاحب المول")
