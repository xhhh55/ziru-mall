'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { asset, cnt, still } from '@/lib/base';
import { DEPTS, GROUPS, look, shopKind } from '@/lib/catalog';
import { arrived } from '@/lib/door';
import { ask, useMall } from '@/lib/engine';
import { norm } from '@/lib/find';
import { openNow } from '@/lib/hours';
import { side, SIDES, type Side } from '@/lib/trust';
import type { DeptKey, Offer, Shop } from '@/lib/types';
import { Back, Empty, Grid, useNow } from './bits';
import { Icon } from './Icon';
import { Shelf } from './Shelf';
import { Front } from './Stores';
import { ShopRate } from './Trust';

const PAGE = 24;

/** تحت كل واجهة: وين، وتقييم اللي اشتروا منه */
const ShopLine = ({ s }: { s: Shop }) => (
  <p className="shl">
    <b>{s.area}</b>
    <ShopRate s={s} small />
  </p>
);

export function Stores() {
  const { cat } = useMall();
  const [g, setG] = useState('');
  const [z, setZ] = useState<Side | ''>('');
  const set = GROUPS.find((x) => x.k === g);
  const list = cat.shops.filter((s) => (!set || s.items.filter((x) => set.l.includes(x.d)).length >= Math.min(3, s.items.length)) && (!z || side(s.area) === z));
  return (
    <div className="allst">
      <header className="hd">
        <h1>
          المحلات <small>{cnt(cat.shops.length, 'محل واحد', 'محلين', 'محلات', 'محل')}</small>
        </h1>
      </header>
      <div className="line" role="group" aria-label="وين">
        {(['r', 'k'] as const).map((k) => (
          <button type="button" key={k} aria-pressed={z === k} onClick={() => setZ(z === k ? '' : k)}>
            {SIDES[k]}
          </button>
        ))}
      </div>
      <div className="line" role="group" aria-label="شنو يبيع">
        <button type="button" aria-pressed={!g} onClick={() => setG('')}>
          الكل
        </button>
        {GROUPS.map((x) => (
          <button type="button" key={x.k} aria-pressed={g === x.k} onClick={() => setG(x.k)}>
            {x.n}
          </button>
        ))}
      </div>
      <div className="wallst">
        {list.map((s, i) => (
          <div key={s.id}>
            <Front s={s} eager={i < 4} />
            <ShopLine s={s} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** رفوف المحل: كل قسم رف، والأكثر بضاعة أول */
const ROW = 10;
export function Store() {
  const id = useSearchParams().get('id') ?? '';
  const { cat, mode } = useMall();
  const now = useNow();
  const s = cat.shops.find((x) => x.id === id);
  const [d, setD] = useState<DeptKey | ''>('');
  const [q, setQ] = useState('');
  const [n, setN] = useState(PAGE);
  const see = (k: DeptKey | ''): void => {
    setD(k);
    setQ('');
    setN(PAGE);
  };
  useEffect(() => {
    setD('');
    setQ('');
    setN(PAGE);
    if (s) arrived();
  }, [id, !s]); // eslint-disable-line react-hooks/exhaustive-deps
  const shelves = useMemo(() => {
    const m = new Map<DeptKey, Offer[]>();
    for (const x of cat.items) if (x.shop.id === id) m.set(x.d, [...(m.get(x.d) ?? []), x]);
    return [...m].sort((a, b) => b[1].length - a[1].length);
  }, [cat, id]);
  if (!s) return mode === 'wait' && id ? <p className="load">يفتح المحل…</p> : <Empty title="ما لكينا هذا المحل" text="يمكن غيّر اسمه أو سد. باقي المحلات مفتوحة." href="/stores/" cta="كل المحلات" />;
  /* المحلات اللي بعده بالصف، وآخر الشارع يرجع لأوله */
  const at = cat.shops.indexOf(s);
  const near = [...cat.shops.slice(at + 1), ...cat.shops.slice(0, at)].slice(0, 4);
  const all = shelves.flatMap(([, l]) => l);
  /* البحث داخل هذا المحل بس */
  const words = norm(q).split(' ').filter(Boolean);
  const l = words.length ? all.filter((x) => words.every((w) => norm(`${x.n} ${DEPTS[x.d]}`).includes(w.replace(/^ال/, '')))) : d ? (shelves.find(([k]) => k === d)?.[1] ?? []) : all;
  const flat = !!d || !!words.length || shelves.length < 2 || all.length <= 12;
  const tel = s.phone.replace(/[^\d+]/g, '');
  const open = now ? openNow(s.hours, now) : null;
  return (
    <div className="store">
      <header className="sth">
        <div className="stt">
          <Back />
          <h1>{s.name}</h1>
          <p>
            {shopKind(s)}، {s.area}
          </p>
          {s.hours ? (
            <p className="opn" data-on={open?.on || undefined}>
              {open ? <i aria-hidden="true" /> : null}
              {open?.t ?? `الدوام: ${s.hours}`}
            </p>
          ) : null}
          <ShopRate s={s} />
          <div className="prow">
            <Link className="btn y" href={s.sample ? '/quote/?new=1' : `/quote/?new=1&shop=${s.id}`} onClick={() => ask(s.sample ? {} : { shop: s.id })}>
              اطلب تسعيرة
            </Link>
            {!s.sample && tel ? (
              <a className="btn" href={`tel:${tel}`}>
                اتصل بالمحل
              </a>
            ) : null}
          </div>
          {s.sample ? <p className="demo">محل نموذج حتى تشوف شكل المول. بضاعته وأسعاره ودوامه للعرض.</p> : null}
        </div>
        {/* من جوّا: المحل من داخله */}
        <img src={asset(`img/360/in-${look(s)}.webp`)} width={1024} height={951} alt="" fetchPriority="high" />
      </header>
      <div className="stb">
        {all.length > 12 ? (
          <label>
            <Icon n="find" />
            <input type="search" value={q} maxLength={40} placeholder={`دوّر داخل ${s.name}`} aria-label={`دوّر داخل ${s.name}`} onChange={(e) => { setQ(e.target.value); setD(''); setN(PAGE); }} />
          </label>
        ) : null}
        {shelves.length > 1 ? (
          <div className="line" role="group" aria-label="أقسام المحل">
            <button type="button" aria-pressed={!d && !q} onClick={() => see('')}>
              كل الرفوف
            </button>
            {shelves.map(([k, x]) => (
              <button type="button" key={k} aria-pressed={d === k} onClick={() => see(k)}>
                {DEPTS[k]} <small>{x.length}</small>
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {flat ? (
        l.length ? (
          <>
            {d ? <h2 className="vh">{DEPTS[d]}</h2> : null}
            <Grid l={l.slice(0, n)} eager={4} />
            {l.length > n ? (
              <button type="button" className="btn k more" onClick={() => setN(n + PAGE)}>
                شوف أكثر
              </button>
            ) : null}
          </>
        ) : (
          <div className="none pad">
            <p>ماكو «{q}» عند {s.name}.</p>
            <Link className="btn" href={`/market/?q=${encodeURIComponent(q)}`}>
              دوّرها بكل المول
            </Link>
          </div>
        )
      ) : (
        shelves.map(([k, x]) =>
          x.length < 3 ? null : (
            <Shelf key={k} id={`sh-${k}`} title={DEPTS[k]} l={x.slice(0, ROW)}>
              {x.length > ROW ? (
                <button type="button" className="btn k" onClick={() => { see(k); scrollTo({ top: 0, behavior: still() ? 'instant' : 'smooth' }); }}>
                  كلها، {x.length}
                </button>
              ) : null}
            </Shelf>
          ),
        )
      )}
      {!flat && shelves.some(([, x]) => x.length < 3) ? (
        <section className="shelfs" aria-label="وبعد عنده">
          <header className="hd">
            <h2>وبعد عنده</h2>
          </header>
          <Grid l={shelves.flatMap(([, x]) => (x.length < 3 ? x : []))} />
        </section>
      ) : null}
      {near.length ? (
        <section className="nbr" aria-labelledby="nr">
          <header className="hd">
            <h2 id="nr">جيرانه بالشارع</h2>
          </header>
          <div className="street">
            {near.map((x) => (
              <Front key={x.id} s={x} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
