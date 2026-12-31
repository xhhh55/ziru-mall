'use client';
// الحاسبة تشتغل بمكانها: الأرضية تنحسب وتنزل بالسلة
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { fmt, obj, qty, store } from '@/lib/base';
import { plan, RULES } from '@/lib/calc';
import { sold, texture } from '@/lib/catalog';
import { add, ask, toast, useMall } from '@/lib/engine';
import { asLine } from '@/lib/quotes';
import { Icon } from './Icon';

const FLOORS: [string, string][] = [
  ['parq_oak', 'باركيه بلوط'],
  ['porc_grey', 'بورسلين رمادي'],
  ['terrazzo', 'تيرازو'],
  ['marble_carrara', 'مرمر كرارة'],
  ['cotto', 'كوتّو'],
];
const LMAX = 8;
const WMAX = 6;

function Calc({ t }: { t?: string }) {
  const { cat } = useMall();
  const router = useRouter();
  const [l, setL] = useState(5);
  const [w, setW] = useState(4);
  const [im, setIm] = useState('parq_oak');
  const rows = useMemo(() => plan(cat, { l, w, h: 3, doors: 1, wins: 1 }, { floor: im, wall: '', ceil: '' }, RULES, true), [cat, l, w, im]);
  const have = rows.filter((x) => sold(x.offers[0]!));
  /* الأرضية نفسها ما عند أي محل: الكمية تنحسب، والسعر يجي بالتسعيرة */
  const bare = !rows[0] || !sold(rows[0].offers[0]!);
  const sum = have.reduce((s, x) => s + x.q * x.offers[0]!.p, 0);
  const side = (t: string, v: number, max: number, set: (n: number) => void) => (
    <label>
      <span>{t}</span>
      <input type="range" min={2} max={max} step={0.5} value={v} aria-valuetext={`${fmt(v)} متر`} onChange={(e) => set(Number(e.target.value))} />
      <b>{fmt(v)} م</b>
    </label>
  );
  return (
    <section className="t-calc" aria-labelledby="tc">
      <h2 id="tc">
        <Link href="/calculator/">{t || 'الحاسبة'}</Link>
      </h2>
      {/* مسقط الغرفة بمقياسه، والخامة بحجمها الحقيقي: البلاطة تغطي 1.6 متر */}
      <div className="plan" aria-hidden="true">
        <i
          style={{
            inlineSize: `${(l / LMAX) * 100}%`,
            blockSize: `${(w / WMAX) * 100}%`,
            backgroundImage: `url(${texture(im)})`,
            backgroundSize: `${(1.6 / l) * 100}% ${(1.6 / w) * 100}%`,
          }}
        >
          <b>{fmt(l * w)} م²</b>
        </i>
      </div>
      <div className="mat5" role="group" aria-label="خامة الأرضية">
        {FLOORS.map(([k, n]) => (
          <button type="button" key={k} aria-label={n} aria-pressed={im === k} onClick={() => setIm(k)} style={{ backgroundImage: `url(${texture(k, true)})` }} />
        ))}
        <span>{FLOORS.find(([k]) => k === im)?.[1]}</span>
      </div>
      <div className="rng">
        {side('الطول', l, LMAX, setL)}
        {side('العرض', w, WMAX, setW)}
      </div>
      <footer>
        <p aria-live="polite">
          <small>تحتاج، ويا {RULES.waste}% هدر للقص</small>
          <b>{qty(rows[0]?.q ?? 0, rows[0]?.offers[0]?.u ?? 'م²')}</b>
          <small>
            {bare ? 'ومواد تركيبها محسوبة وياها' : `${fmt(sum)} د.ع${have.length > 1 ? '، ويا مواد تركيبها' : ''}`}
          </small>
        </p>
        <button
          type="button"
          className="btn y"
          onClick={() => {
            if (bare) {
              ask({ size: l * w, lines: rows.map((x) => asLine(x.offers[0]!, x.q)) });
              return router.push('/quote/?new=1');
            }
            for (const x of have) add(x.offers[0]!.id, x.q, true);
            toast('الأرضية ومواد تركيبها صارت بالسلة', { label: 'افتح السلة', run: () => router.push('/cart/') });
          }}
        >
          {bare ? null : <Icon n="cart" />}
          {bare ? 'خلي المحلات تسعّرها' : 'أضف الكمية للسلة'}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            const s = obj(store.get('zm_calc'));
            store.set('zm_calc', { r: { h: 3, doors: 1, wins: 1, ...obj(s.r), l, w }, k: { ...obj(s.k), floor: im } });
            router.push('/calculator/');
          }}
        >
          احسب الغرفة كلها
        </button>
      </footer>
    </section>
  );
}

export const Services = ({ t }: { t?: string }) => (
  <div className="tools2">
    <Calc t={t} />
  </div>
);
