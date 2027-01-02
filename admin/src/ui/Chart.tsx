'use client';
// رسمين بس: أعمدة بالوقت، وأشرطة بالترتيب. لون واحد لأنها سلسلة وحدة، والجدول جنبها
import { useState, type ReactNode } from 'react';
import { fmt } from '@/lib/base';
import { Seg } from './kit';

export interface Day {
  d: string;
  n: number;
  v: number;
}
const LATN = 'ar-IQ-u-nu-latn';
const dt = (d: string, o: Intl.DateTimeFormatOptions): string => new Date(`${d}T12:00:00+03:00`).toLocaleDateString(LATN, { ...o, timeZone: 'Asia/Baghdad' });
/** رقم مدوّر فوگ أعلى عمود */
function top(v: number): number {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((k) => k * p).find((x) => x >= v)!;
}
const short = (n: number): string => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)} مليون` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)} ألف` : fmt(n));
/** الفترة الطويلة تنجمع أسابيع أو أشهر حتى الأعمدة تبقى تنقرا */
function group(l: Day[]): { k: string; t: string; full: string; n: number; v: number }[] {
  const one = (d: Day): { k: string; t: string; full: string; n: number; v: number } => ({ k: d.d, t: dt(d.d, { day: 'numeric' }), full: dt(d.d, { weekday: 'long', day: 'numeric', month: 'long' }), n: d.n, v: d.v });
  if (l.length <= 31) return l.map(one);
  const by = new Map<string, Day[]>();
  for (const [i, d] of l.entries()) {
    const k = l.length <= 120 ? String(Math.floor(i / 7)) : d.d.slice(0, 7);
    by.set(k, [...(by.get(k) ?? []), d]);
  }
  return [...by.values()].map((g) => {
    const a = g[0]!.d;
    const b = g.at(-1)!.d;
    const s = (f: 'n' | 'v'): number => g.reduce((q, x) => q + x[f], 0);
    const m = l.length > 120;
    return { k: a, t: m ? dt(a, { month: 'short' }) : dt(a, { day: 'numeric', month: 'numeric' }), full: m ? dt(a, { month: 'long', year: 'numeric' }) : `${dt(a, { day: 'numeric', month: 'long' })} إلى ${dt(b, { day: 'numeric', month: 'long' })}`, n: s('n'), v: s('v') };
  });
}
type Names = { v: [string, string]; n?: [string, string] };
const SALES: Names = { v: ['المبيعات', 'د.ع'], n: ['الطلبات', 'طلب'] };
/** names: اسم كل قياس ووحدته. بلا n يعني قياس واحد */
export function Days({ l, title, extra, names = SALES }: { l: Day[]; title: string; extra?: ReactNode; names?: Names }) {
  const [f, setF] = useState<'v' | 'n'>('v');
  const [at, setAt] = useState<number | null>(null);
  const [tab, setTab] = useState(false);
  const g = group(l);
  const mx = top(Math.max(...g.map((x) => x[f])));
  const step = Math.ceil(g.length / 16);
  const c = at === null ? null : g[at];
  const one = (k: 'v' | 'n'): string => `${fmt(c![k])} ${names[k]?.[1] ?? ''}`;
  return (
    <section className="chart">
      <header>
        <h2>{title}</h2>
        {names.n ? (
          <Seg
            l={[
              ['v', names.v[0]],
              ['n', names.n[0]],
            ]}
            v={f}
            set={setF}
            label="شنو ينعرض"
          />
        ) : null}
        <button type="button" className="tx" aria-pressed={tab} onClick={() => setTab(!tab)}>
          {tab ? 'الرسم' : 'جدول'}
        </button>
        {extra}
      </header>
      {tab ? (
        <div className="tbl">
          <table>
            <thead>
              <tr>
                <th scope="col">اليوم</th>
                {names.n ? <th scope="col">{names.n[0]}</th> : null}
                <th scope="col">{names === SALES ? 'المبيعات د.ع' : names.v[0]}</th>
              </tr>
            </thead>
            <tbody>
              {g.map((x) => (
                <tr key={x.k}>
                  <th scope="row">{x.full}</th>
                  {names.n ? <td>{fmt(x.n)}</td> : null}
                  <td>{fmt(x.v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bars" role="img" aria-label={`${title}. الجدول من زر جدول.`} onPointerLeave={() => setAt(null)}>
          <div className="ax" aria-hidden="true">
            {[1, 0.5, 0].map((k) => (
              <span key={k}>{short(mx * k)}</span>
            ))}
          </div>
          <div className="plot">
            {g.map((x, i) => (
              <div key={x.k} data-on={at === i || undefined} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
                <i style={{ blockSize: `${x[f] ? Math.max(1, (x[f] / mx) * 100) : 0}%` }} />
                <small>{i % step === 0 ? x.t : ''}</small>
              </div>
            ))}
            {c ? (
              <p className="tip" style={{ insetInlineStart: `${Math.min(82, Math.max(12, ((at! + 0.5) / g.length) * 100))}%` }}>
                <b>{one(f)}</b>
                {names.n ? <span>{one(f === 'v' ? 'n' : 'v')}</span> : null}
                <small>{c.full}</small>
              </p>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
export interface Rank {
  k: string;
  v: number;
  say?: string;
}
/** ترتيب: الأول أطول، والرقم مكتوب بصف كل واحد */
export function Ranks({ t, l, unit, none = 'بعد ماكو أرقام' }: { t: string; l: Rank[]; unit?: string; none?: string }) {
  const [all, setAll] = useState(false);
  const mx = Math.max(1, ...l.map((x) => x.v));
  return (
    <section className="ranks">
      <h2>{t}</h2>
      {l.length ? (
        <table>
          <tbody>
            {l.slice(0, all ? 50 : 6).map((x, i) => (
              <tr key={i}>
                <th scope="row">
                  <bdi>{x.k}</bdi>
                  {x.say ? <small>{x.say}</small> : null}
                  <i style={{ inlineSize: `${(x.v / mx) * 100}%` }} />
                </th>
                <td>
                  {fmt(x.v)}
                  {unit ? <small> {unit}</small> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mut">{none}</p>
      )}
      {l.length > 6 ? (
        <button type="button" className="tx" onClick={() => setAll(!all)}>
          {all ? 'أقل' : `كلها (${fmt(l.length)})`}
        </button>
      ) : null}
    </section>
  );
}
