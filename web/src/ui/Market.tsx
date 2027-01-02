'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { cnt, fmt } from '@/lib/base';
import { DEPTS, groupOf, GROUPS, inSpace, isDept, isSpace, SPACES } from '@/lib/catalog';
import { SECTORS } from '@/lib/config';
import { ask, useMall } from '@/lib/engine';
import { count, facets, filter, link, NONE, read, sort, SORTS, sorts, type Filt } from '@/lib/filter';
import { find } from '@/lib/find';
import type { Offer, SpaceKey } from '@/lib/types';
import { Board, Grid, Scene, Sheet } from './bits';
import { Active, Filters } from './Filters';
import { Icon } from './Icon';
import { News } from './Ping';
import { Seek } from './Search';

const PAGE = 24;

export function Market() {
  const { cat, cfg, mode } = useMall();
  const wait = mode === 'wait' && !cat.items.length;
  const q = useSearchParams();
  const router = useRouter();
  const word = (q.get('q') ?? '').slice(0, 120);
  const d = q.get('d');
  const s = q.get('s');
  const dept = isDept(d) ? d : null;
  const space = isSpace(s) ? s : null;
  const group = GROUPS.find((g) => g.k === q.get('g')) ?? (dept ? groupOf(dept) : null);
  const here = q.toString();
  const f = useMemo(() => read(new URLSearchParams(here)), [here]);
  const [n, setN] = useState(PAGE);
  const [open, setOpen] = useState(false);
  useEffect(() => setN(PAGE), [here]);
  /* التبويب المختار ينشاف وحده بالموبايل */
  useEffect(() => {
    const on = document.querySelector('.market .bar .chips [aria-current]');
    const row = on?.parentElement;
    if (!on || !row) return;
    const a = on.getBoundingClientRect();
    const b = row.getBoundingClientRect();
    row.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2 });
  }, [here]);
  /** الرابط يتغير بمكانه، بلا تحميل صفحة */
  const set = (p: Partial<Filt>): void => history.replaceState(null, '', link(new URLSearchParams(here), { ...f, ...p }));

  const found = useMemo(() => (word ? find(cat, word, 160) : null), [cat, word]);
  /** كل بضاعة هذا المكان قبل الفلترة */
  const base = useMemo<Offer[]>(() => {
    if (found) return found.own ? found.items : found.items.flatMap((x) => cat.same(x));
    return cat.items.filter((x) => (space ? inSpace(x, space) : dept ? x.d === dept : group ? group.l.includes(x.d) : true));
  }, [cat, found, space, dept, group]);
  const c = useMemo(() => facets(base), [base]);
  const list = useMemo<Offer[]>(() => {
    const l = filter(cat, base, f);
    if (f.sort) return sort(l, f.sort);
    if (word || space || group) return l;
    /* السوق كله بلا اختيار: من كل قسم قطعة بالدور، حتى أول شاشة تبيّن التنوع */
    const by = GROUPS.map((g) => l.filter((x) => g.l.includes(x.d)));
    return Array.from({ length: Math.max(0, ...by.map((b) => b.length)) }, (_, i) => by.map((b) => b[i]))
      .flat()
      .filter((x): x is Offer => !!x);
  }, [cat, base, f, word, space, group]);
  const on = count(f);
  /* أماكن القطاع المختار، وإذا المكان مفتوح فأماكن قطاعه */
  const sec = SECTORS.find((x) => x.k === f.sec) ?? (space ? SECTORS.find((x) => x.l.includes(space)) : undefined);
  const places = ([...(sec ? sec.l : SECTORS.flatMap((x) => x.l)), 'structure'] as SpaceKey[]).filter((k) => k === space || cat.spaces.has(k));
  /* فروع القسم اللي بيها بضاعة، والمفتوح يبقى مبين حتى لو فارغ */
  const subs = group ? group.l.filter((k) => k === dept || cat.groups.some((g) => g.l.includes(k))) : [];
  const title = word ? `نتائج «${word}»` : space ? SPACES[space].n : dept ? DEPTS[dept] : group ? group.n : f.off ? 'العروض' : f.sec ? cfg.sectors[f.sec].n : 'السوق';
  const blank = !word && !space && !dept && !group;
  const total = cnt(list.length, 'مادة وحدة', 'مادتين', 'مواد', 'مادة');

  const pills = (l: [string, string, boolean][], label: string) => (
    <nav className="chips" aria-label={label}>
      {l.map(([h, t, cur]) => (
        <Link key={h + t} href={h} aria-current={cur || undefined}>
          {t}
        </Link>
      ))}
    </nav>
  );
  return (
    <div className="market">
      {group && !word ? (
        <header className="dh">
          <Scene k={group.k} eager />
          <h1>
            {title}
            <small>{dept ? group.n : group.t}</small>
          </h1>
        </header>
      ) : (
        <header className="mh" data-w={word || undefined}>
          <h1>{title}</h1>
          {word ? <Seek word={word} /> : null}
        </header>
      )}
      {found?.un.length ? <p className="und">فهمنا: {found.un.join('، ')}</p> : null}
      {blank && !on ? <Board /> : null}
      <div className="bar">
        {group && !word
          ? pills([[`/market/?g=${group.k}`, 'الكل', !dept], ...subs.map((k): [string, string, boolean] => [`/market/?d=${k}`, DEPTS[k], dept === k])], group.n)
          : space || blank
            ? pills(
                places.map((k) => [space === k ? '/market/' : `/market/?s=${k}`, SPACES[k].n, space === k]),
                'حسب المكان',
              )
            : null}
      </div>
      <div className="mgrid">
        <aside aria-label="الفلاتر">
          <Filters c={c} f={f} set={set} />
        </aside>
        <div>
          <div className="tool">
            <button type="button" className="btn fbtn" aria-haspopup="dialog" onClick={() => setOpen(true)}>
              <Icon n="tune" />
              فلترة
              {on ? <b>{on}</b> : null}
            </button>
            <p aria-live="polite">{wait ? 'لحظة…' : total}</p>
            <label>
              <span className="vh">الترتيب</span>
              <select value={f.sort} onChange={(e) => set({ sort: e.target.value })}>
                {sorts(base).map((k) => (
                  <option key={k} value={k}>
                    {SORTS[k]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Active c={c} f={f} set={set} />
          {list.length || wait ? (
            <Grid l={list.slice(0, n)} eager={4} wait={9} />
          ) : (
            <div className="none">
              <p>
                {on
                  ? 'ماكو مادة تنطبق عليها كل هاي الشروط.'
                  : word
                    ? 'ما لكينا شي بهذا الوصف. جرّب كلمة ثانية، أو اطلبها والمحلات تسعّرها.'
                    : `ماكو بضاعة بـ${title} هسه. اكتب شنو تحتاج، والمحلات تسعّره.`}
              </p>
              {on ? (
                <button type="button" className="btn y" onClick={() => set({ ...NONE, sort: f.sort })}>
                  شيل الفلاتر
                </button>
              ) : (
                <div className="prow">
                  <Link className="btn y" href="/quote/?new=1" onClick={() => ask({ ...(space ? { space } : {}), lines: word ? [{ n: word.slice(0, 70), q: 1, u: 'قطعة' }] : [] })}>
                    اطلب تسعيرة
                  </Link>
                  <button type="button" className="btn" onClick={() => router.push('/market/')}>
                    <Icon n="grid" />
                    كل الأقسام
                  </button>
                </div>
              )}
            </div>
          )}
          {list.length > n ? (
            <button type="button" className="btn more" onClick={() => setN(n + PAGE)}>
              شوف أكثر، باقي {fmt(list.length - n)}
            </button>
          ) : null}
        </div>
      </div>
      {open ? (
        <Sheet
          title="الفلترة"
          close={() => setOpen(false)}
          foot={
            <button type="button" className="btn y wide">
              شوف {total}
            </button>
          }
        >
          <Filters c={c} f={f} set={set} />
        </Sheet>
      ) : null}
      {blank && f.off ? <News /> : null}
      {blank || cat.groups.filter((g) => g.k !== group?.k).length < 1 ? null : (
        <section className="rest" aria-labelledby="rs">
          <h2 id="rs">باقي الأقسام</h2>
          <Board now={group?.k} />
        </section>
      )}
    </div>
  );
}
