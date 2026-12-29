'use client';
// الأقسام: تسع مشاهد بألوانها الحقيقية على خلفية وحدة
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { nItems } from '@/lib/base';
import { GROUPS, uniq, type Catalog, type Group } from '@/lib/catalog';
import { useMall } from '@/lib/engine';
import type { Offer } from '@/lib/types';
import { Grid, Scene } from './bits';
import { Icon } from './Icon';

/** ترتيب اللوحة: العريض والطويل بالتناوب */
const ORDER: [string, 'w' | 't'][] = [
  ['home', 'w'],
  ['surface', 't'],
  ['power', 't'],
  ['water', 't'],
  ['yard', 't'],
  ['open', 'w'],
  ['pro', 'w'],
  ['air', 't'],
  ['base', 't'],
];

export function Depts() {
  const { cat } = useMall();
  return (
    <section className="depts" aria-labelledby="dp">
      <h2 id="dp" className="vh">
        الأقسام
      </h2>
      <ul>
        {ORDER.map(([k, s]) => {
          const g = GROUPS.find((x) => x.k === k)!;
          const n = uniq(
            cat,
            cat.items.filter((x) => g.l.includes(x.d)),
          ).length;
          return (
            <li key={k} data-s={s}>
              <Link href={`/market/?g=${k}`}>
                <Scene k={k} tallAt={s === 't' ? 'all' : '(max-width: 0px)'} />
                <h3>{g.n}</h3>
                <small>{nItems(n)}</small>
                <i>
                  <Icon n="next" />
                </i>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** قطع الواجهة أول، وبعدها من كل قسم بالدور حتى ما يغلب قسم واحد */
function pick(cat: Catalog, g: Group, n: number): Offer[] {
  const l = uniq(
    cat,
    cat.items.filter((x) => g.l.includes(x.d)),
  );
  const by = g.l.map((d) => l.filter((x) => x.d === d));
  const turn = Array.from({ length: 12 }, (_, i) => by.map((b) => b[i])).flat();
  const seen = new Set<string>();
  return [...g.c.map((im) => l.find((x) => x.im === im)), ...turn]
    .filter((x): x is Offer => {
      const k = x?.im ?? x?.id;
      if (!x || !k || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, n);
}

/** حايط البضاعة: تبويب لكل قسم، ومشهده وياه */
export function Wall({ t }: { t?: string }) {
  const { cat } = useMall();
  const [k, setK] = useState('home');
  const g = GROUPS.find((x) => x.k === k)!;
  const l = useMemo(() => pick(cat, g, 8), [cat, g]);
  return (
    <section className="wall" aria-labelledby="wl">
      <header className="hd">
        <h2 id="wl">{t || 'من بضاعة المحلات'}</h2>
        <div className="line" role="group" aria-label="القسم">
          {GROUPS.map((x) => (
            <button type="button" key={x.k} aria-pressed={x.k === k} onClick={() => setK(x.k)}>
              {x.n}
            </button>
          ))}
        </div>
      </header>
      <Grid l={l}>
        <Link className="lead1" key={k} href={`/market/?g=${k}`}>
          <Scene k={k} tallAt="all" />
          <h3>{g.n}</h3>
          <span className="btn y">شوف القسم كله</span>
        </Link>
      </Grid>
    </section>
  );
}
