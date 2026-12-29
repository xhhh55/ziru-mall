'use client';
import { useEffect, useState } from 'react';
import { fmt, latin } from '@/lib/base';
import { SECTORS } from '@/lib/config';
import { useMall } from '@/lib/engine';
import { NONE, toPos, toPrice, type Facets, type Filt } from '@/lib/filter';
import { Icon } from './Icon';

type Set = (p: Partial<Filt>) => void;

/** رقم ينكتب على راحته، وينطبق من يخلص */
function Num({ v, set, label, hint }: { v: number; set: (n: number) => void; label: string; hint: string }) {
  const [t, setT] = useState(v ? fmt(v) : '');
  useEffect(() => setT(v ? fmt(v) : ''), [v]);
  const go = (): void => set(Number(latin(t).replace(/[^\d]/g, '')) || 0);
  return (
    <label>
      {label}
      <input
        inputMode="numeric"
        value={t}
        placeholder={hint}
        maxLength={11}
        onChange={(e) => setT(e.target.value)}
        onBlur={go}
        onKeyDown={(e) => {
          if (e.key === 'Enter') go();
        }}
      />
    </label>
  );
}

/** نطاق السعر: أعمدة توزيع البضاعة، ومقبضين فوگها */
function Range({ c, f, set }: { c: Facets; f: Filt; set: Set }) {
  const a0 = f.lo ? toPos(f.lo, c.low, c.high) : 0;
  const b0 = f.hi ? toPos(f.hi, c.low, c.high) : 1;
  const [a, setA] = useState(a0);
  const [b, setB] = useState(b0);
  useEffect(() => setA(a0), [a0]);
  useEffect(() => setB(b0), [b0]);
  const done = (): void => set({ lo: a > 0.004 ? toPrice(a, c.low, c.high) : 0, hi: b < 0.996 ? toPrice(b, c.low, c.high) : 0 });
  const slide = (v: number, on: (n: number) => void, label: string) => (
    <input
      type="range"
      min={0}
      max={1}
      step={0.005}
      value={v}
      aria-label={label}
      aria-valuetext={`${fmt(toPrice(v, c.low, c.high))} دينار`}
      onChange={(e) => on(Number(e.target.value))}
      onPointerUp={done}
      onKeyUp={done}
    />
  );
  return (
    <div className="rg">
      <div className="bars1" aria-hidden="true">
        {c.bars.map((h, i) => {
          const p = (i + 0.5) / c.bars.length;
          return <i key={i} data-on={(p >= a && p <= b) || undefined} style={{ blockSize: `${h ? Math.max(8, h * 100) : 2}%` }} />;
        })}
      </div>
      <div className="rg2" style={{ '--a': a, '--b': b } as React.CSSProperties}>
        {slide(a, (n) => setA(Math.min(n, b - 0.02)), 'أقل سعر')}
        {slide(b, (n) => setB(Math.max(n, a + 0.02)), 'أعلى سعر')}
      </div>
      <div className="fields">
        <Num label="من" v={f.lo} hint={fmt(c.low)} set={(lo) => set({ lo })} />
        <Num label="لحد" v={f.hi} hint={fmt(c.high)} set={(hi) => set({ hi })} />
      </div>
    </div>
  );
}

const Tick = ({ on, set, t, n }: { on: boolean; set: () => void; t: string; n?: number }) => (
  <label className="tick">
    <input type="checkbox" checked={on} onChange={set} />
    <span>{t}</span>
    {n === undefined ? null : <small>{fmt(n)}</small>}
  </label>
);
const flip = <T,>(l: T[], x: T): T[] => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);

export function Filters({ c, f, set }: { c: Facets; f: Filt; set: Set }) {
  const { cfg } = useMall();
  const [all, setAll] = useState(false);
  const shops = all || c.shops.length < 8 ? c.shops : c.shops.slice(0, 6);
  return (
    <div className="fil">
      {c.high > c.low ? (
        <fieldset>
          <legend>السعر</legend>
          <Range c={c} f={f} set={set} />
        </fieldset>
      ) : null}
      <fieldset>
        <Tick on={f.have} set={() => set({ have: !f.have })} t="موجود بالمحل هسه" />
        {c.off || f.off ? <Tick on={f.off} set={() => set({ off: !f.off })} t="عليه خصم" n={c.off} /> : null}
      </fieldset>
      <fieldset>
        <legend>نوع المشروع</legend>
        <div className="chips">
          {SECTORS.map((s) => (
            <button type="button" key={s.k} aria-pressed={f.sec === s.k} onClick={() => set({ sec: f.sec === s.k ? '' : s.k })}>
              {cfg.sectors[s.k].n}
            </button>
          ))}
        </div>
      </fieldset>
      {c.zones.length > 1 || f.zone ? (
        <fieldset>
          <legend>المحل وين؟</legend>
          <div className="chips">
            {c.zones.map((z) => (
              <button type="button" key={z.k} aria-pressed={f.zone === z.k} onClick={() => set({ zone: f.zone === z.k ? '' : z.k })}>
                {z.t} <small>{fmt(z.n)}</small>
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}
      {c.tiles.length > 1 || f.tile ? (
        <fieldset>
          <legend>مقاس البلاطة، سم</legend>
          <div className="chips">
            {c.tiles.map((t) => (
              <button type="button" key={t.t} aria-pressed={f.tile === t.t} onClick={() => set({ tile: f.tile === t.t ? '' : t.t })}>
                <bdi dir="ltr">{t.t}</bdi>
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}
      {c.dims || f.w || f.h ? (
        <fieldset>
          <legend>يوسع بمكاني، سم</legend>
          <div className="fields">
            <Num label="عرض المكان" v={f.w} hint="200" set={(w) => set({ w })} />
            <Num label="ارتفاعه" v={f.h} hint="90" set={(h) => set({ h })} />
          </div>
        </fieldset>
      ) : null}
      {c.shops.length > 1 || f.shops.length ? (
        <fieldset>
          <legend>المحل</legend>
          {shops.map((s) => (
            <Tick key={s.id} on={f.shops.includes(s.id)} set={() => set({ shops: flip(f.shops, s.id) })} t={s.name} n={s.n} />
          ))}
          {shops.length < c.shops.length ? (
            <button type="button" className="lnk" onClick={() => setAll(true)}>
              كل المحلات ({fmt(c.shops.length)})
            </button>
          ) : null}
        </fieldset>
      ) : null}
    </div>
  );
}

/** الفلاتر الشغالة، كل وحدة تنشال بضغطة */
export function Active({ c, f, set }: { c: Facets; f: Filt; set: Set }) {
  const { cfg } = useMall();
  const l: [string, Partial<Filt>][] = [];
  if (f.lo || f.hi) l.push([f.lo && f.hi ? `${fmt(f.lo)} لحد ${fmt(f.hi)}` : f.lo ? `فوق ${fmt(f.lo)}` : `لحد ${fmt(f.hi)}`, { lo: 0, hi: 0 }]);
  if (f.have) l.push(['موجود بالمحل', { have: false }]);
  if (f.off) l.push(['عليه خصم', { off: false }]);
  if (f.sec) l.push([cfg.sectors[f.sec].n, { sec: '' }]);
  if (f.zone) l.push([f.zone === 'k' ? 'الكرخ' : 'الرصافة', { zone: '' }]);
  if (f.tile) l.push([f.tile, { tile: '' }]);
  if (f.w) l.push([`عرض لحد ${fmt(f.w)} سم`, { w: 0 }]);
  if (f.h) l.push([`ارتفاع لحد ${fmt(f.h)} سم`, { h: 0 }]);
  for (const id of f.shops) l.push([c.shops.find((s) => s.id === id)?.name ?? 'محل', { shops: f.shops.filter((x) => x !== id) }]);
  if (!l.length) return null;
  return (
    <div className="act1 chips" role="group" aria-label="الفلاتر المختارة">
      {l.map(([t, p]) => (
        <button type="button" key={t} aria-label={`شيل ${t}`} onClick={() => set(p)}>
          {t}
          <Icon n="x" />
        </button>
      ))}
      <button type="button" className="lnk" onClick={() => set({ ...NONE, sort: f.sort })}>
        شيل الكل
      </button>
    </div>
  );
}
