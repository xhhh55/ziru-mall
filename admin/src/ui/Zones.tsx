'use client';
// أجرة التوصيل حسب المنطقة: المحل يكتب وين تفرق الأجرة بس، والباقي على الأجرة العادية
import { useState } from 'react';
import { fmt } from '@/lib/base';
import type { Zone } from '@/lib/types';
import { feeTo, GOVS, HOME } from '@/lib/zone';
import { Oops } from '~/lib/db';
import { Num, Seg } from './kit';
import { Icon } from './Icon';

export interface ZoneRow {
  /** k r o، أو g:محافظة، أو a بمناطق مفصولة بفوارز */
  t: string;
  a: string;
  f: number | null;
  no: boolean;
}
export function zoneRows(l: Zone[] | undefined): ZoneRow[] {
  const out: ZoneRow[] = [];
  for (const z of l ?? []) {
    const a = z.k.startsWith('a:') ? z.k.slice(2) : '';
    const r: ZoneRow = { t: a ? 'a' : z.k, a, f: z.f ?? null, no: z.f === undefined || z.f === null };
    const p = out.at(-1);
    /* مناطق ورا بعض بنفس الأجرة ترجع بسطر واحد مثل ما انكتبت */
    if (a && p?.t === 'a' && p.no === r.no && p.f === r.f) p.a += `، ${a}`;
    else out.push(r);
  }
  return out;
}
const split = (a: string): string[] => a.split(/[،,\n]/).map((x) => x.trim()).filter(Boolean);
export function packZones(l: ZoneRow[], strict = true): Zone[] {
  const out: Zone[] = [];
  const seen = new Set<string>();
  for (const r of l) {
    const ks = r.t === 'a' ? split(r.a).map((a) => `a:${a}`) : [r.t];
    if (strict) {
      if (!ks.length) throw new Oops('اكتب اسم المنطقة، أو احذف سطرها');
      if (ks.some((k) => k.startsWith('a:') && (k.length < 4 || k.length > 42))) throw new Oops('اسم المنطقة من حرفين إلى 40 حرف');
      if (!r.no && r.f === null) throw new Oops('اكتب أجرة كل منطقة، أو اختار «ما نوصل»');
    }
    for (const k of ks) {
      if (seen.has(k)) {
        if (strict) throw new Oops('نفس المنطقة مكتوبة مرتين');
        continue;
      }
      seen.add(k);
      out.push(r.no || r.f === null ? { k } : { k, f: r.f });
    }
  }
  if (out.length > 80) throw new Oops('لحد 80 منطقة');
  return out;
}
export function Zones({ l, set, fee }: { l: ZoneRow[]; set: (l: ZoneRow[]) => void; fee: number }) {
  const [gov, setGov] = useState(HOME);
  const [q, setQ] = useState('');
  const up = (i: number, v: Partial<ZoneRow>): void => set(l.map((x, j) => (j === i ? { ...x, ...v } : x)));
  const has = new Set(l.map((x) => x.t));
  const res = l.length && (q.trim() || gov !== HOME) ? feeTo({ fee, zones: packZones(l, false) }, { gov, area: q }) : undefined;
  return (
    <section className="sec zones">
      <h3>أجرة تفرق حسب المنطقة</h3>
      <p className="mut">اكتب بس الأماكن اللي أجرتها غير، أو اللي ما توصلها. الباقي كله على الأجرة العادية. صفر يعني مجاني.</p>
      {l.length ? (
        <ul>
          {l.map((x, i) => (
            <li key={i}>
              <select aria-label="المكان" value={x.t} onChange={(e) => up(i, { t: e.target.value })}>
                <option value="a">منطقة باسمها</option>
                {(
                  [
                    ['k', 'الكرخ كله'],
                    ['r', 'الرصافة كلها'],
                    ['o', 'خارج بغداد'],
                  ] as const
                ).map(([k, t]) => (
                  <option key={k} value={k} disabled={has.has(k) && x.t !== k}>
                    {t}
                  </option>
                ))}
                <optgroup label="محافظة وحدة">
                  {GOVS.slice(1).map((g) => (
                    <option key={g} value={`g:${g}`} disabled={has.has(`g:${g}`) && x.t !== `g:${g}`}>
                      {g}
                    </option>
                  ))}
                </optgroup>
              </select>
              {x.t === 'a' ? <input aria-label="أسماء المناطق" value={x.a} maxLength={400} placeholder="زيونة، الكرادة" onChange={(e) => up(i, { a: e.target.value })} /> : null}
              <Seg
                l={[
                  ['y', 'نوصل'],
                  ['n', 'ما نوصل'],
                ]}
                v={x.no ? 'n' : 'y'}
                set={(v) => up(i, { no: v === 'n' })}
                label="نوصل لهالمكان"
              />
              {x.no ? <span /> : <Num v={x.f} set={(f) => up(i, { f })} unit="د.ع" label="الأجرة" />}
              <button type="button" className="ib" aria-label="احذف هالسطر" onClick={() => set(l.filter((_, j) => j !== i))}>
                <Icon n="x" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button type="button" className="btn ghost sm" onClick={() => set([...l, { t: l.length || has.has('a') ? 'a' : 'o', a: '', f: null, no: false }])}>
        <Icon n="plus" />
        ضيف منطقة
      </button>
      {l.length ? (
        <div className="test">
          <b>جرّبها مثل الزبون</b>
          <div>
            <select aria-label="المحافظة" value={gov} onChange={(e) => setGov(e.target.value)}>
              {GOVS.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <input aria-label="المنطقة" value={q} placeholder="المنصور" onChange={(e) => setQ(e.target.value)} />
            <output>{res === undefined ? 'اكتب منطقة' : res === null ? 'ما نوصل' : res ? `${fmt(res)} د.ع` : 'مجاني'}</output>
          </div>
        </div>
      ) : null}
    </section>
  );
}
