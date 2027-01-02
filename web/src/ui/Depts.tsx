'use client';
// الأقسام: تسع مشاهد بألوانها الحقيقية على خلفية وحدة
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { nItems } from '@/lib/base';
import { uniq, type Catalog, type Group } from '@/lib/catalog';
import { useMall } from '@/lib/engine';
import type { Offer } from '@/lib/types';
import { Grid, Scene } from './bits';
import { Icon } from './Icon';

const ORDER = ['home', 'surface', 'power', 'water', 'yard', 'open', 'pro', 'air', 'base'];
/** شكل اللوحة لكل عدد أقسام: f يملي الصف، w نصه، t ربعه. ولا عدد يخلي فراغ */
const SHAPE = ['', 'f', 'ww', 'wtt', 'tttt', 'wttww', 'wttttw', 'wtttttt', 'wttttwww', 'wttttwwtt'];
/* أكثر من تسعة: كل شكل يكمل صفوفه، فينرصّون ورا بعض */
const shape = (n: number): string => (n < 10 ? SHAPE[n]! : SHAPE[9] + shape(n - 9));

export function Depts() {
  const { cat, mode } = useMall();
  const l = [...ORDER.flatMap((k) => cat.groups.find((g) => g.k === k) ?? []), ...cat.groups.filter((g) => !ORDER.includes(g.k))];
  if (!cat.items.length && mode !== 'wait') return null;
  return (
    <section className="depts" aria-labelledby="dp">
      <h2 id="dp" className="vh">
        الأقسام
      </h2>
      <ul>
        {l.map((g, i) => {
          const { k } = g;
          const s = shape(l.length)[i];
          const n = uniq(
            cat,
            cat.items.filter((x) => g.l.includes(x.d)),
          ).length;
          return (
            <li key={k} data-s={s}>
              <Link href={`/market/?g=${k}`}>
                <Scene k={k} tallAt={s === 't' ? 'all' : '(max-width: 0px)'} />
                <h3>{g.n}</h3>
                {n ? <small>{nItems(n)}</small> : null}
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
  const { cat, mode } = useMall();
  const [on, setK] = useState('home');
  /* أول تبويب الأثاث، وإذا ماكو أثاث فأول قسم بيه بضاعة */
  const g = cat.groups.find((x) => x.k === on) ?? cat.groups[0]!;
  const { k } = g;
  const l = useMemo(() => {
    const p = pick(cat, g, 8);
    return p.length > 4 && p.length < 8 ? p.slice(0, 4) : p;
  }, [cat, g]);
  if (!cat.items.length && mode !== 'wait') return null;
  return (
    <section className="wall" aria-labelledby="wl">
      <header className="hd">
        <h2 id="wl">{t || 'من بضاعة المحلات'}</h2>
        {cat.groups.length > 1 ? (
          <div className="line" role="group" aria-label="القسم">
            {cat.groups.map((x) => (
              <button type="button" key={x.k} aria-pressed={x.k === k} onClick={() => setK(x.k)}>
                {x.n}
              </button>
            ))}
          </div>
        ) : null}
      </header>
      <Grid l={l} wait={8}>
        <Link className="lead1" key={k} href={`/market/?g=${k}`} data-few={l.length && l.length < 4 ? l.length : undefined}>
          <Scene k={k} tallAt="all" />
          <h3>{g.n}</h3>
          <span className="btn y">شوف القسم كله</span>
        </Link>
      </Grid>
    </section>
  );
}
