'use client';
// ألوان ومقاسات المادة: تكتب اللون والمقاس مرة، وكل واحد منهم يصير إله سعر ومخزون وصورة
import { useState } from 'react';
import { fmt } from '@/lib/base';
import type { Choice } from '@/lib/types';
import type { Product } from '~/lib/data';
import { media, Oops } from '~/lib/db';
import { Num, Switch } from './kit';
import { useUpload } from './Photo';
import { Icon } from './Icon';

interface Cell {
  id?: string;
  p: number | null;
  st: number | null;
  st0: number | null;
  ph: string | null;
  live: boolean;
}
export interface Grid {
  cs: { c: string; x: string }[];
  ss: string[];
  cell: Record<string, Cell>;
}
export type Kid = Pick<Product, 'id' | 'price' | 'stock' | 'photo' | 'live'> & { opt: Choice };
const MOST = 60;
const key = (c: string, s: string): string => `${c}\n${s}`;
const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();
/** ألوان السوق بأسمائها، حتى اللون يطلع وحده من تكتب اسمه */
const TINTS: [string, string][] = [
  ['أبيض', '#ffffff'],
  ['كريمي', '#f1e7d0'],
  ['بيجي', '#d9c7a3'],
  ['رمادي فاتح', '#c9ccd0'],
  ['رمادي', '#8b8f94'],
  ['فحمي', '#3a3d42'],
  ['أسود', '#111111'],
  ['خشبي فاتح', '#c49a6c'],
  ['بني', '#7a4a2b'],
  ['جوزي', '#5b3a26'],
  ['ذهبي', '#c9a227'],
  ['فضي', '#b8bcc2'],
  ['نحاسي', '#b06a3b'],
  ['أحمر', '#b3261e'],
  ['وردي', '#d98fa0'],
  ['أصفر', '#f2c230'],
  ['زيتوني', '#6b6f3a'],
  ['أخضر', '#3f7a4d'],
  ['أزرق', '#2d5fa8'],
  ['كحلي', '#1c2b4a'],
];
const tint = (n: string): string | null => TINTS.find(([t]) => same(t, n))?.[1] ?? null;

export function gridOf(l: Kid[]): Grid | null {
  if (!l.length) return null;
  const g: Grid = { cs: [], ss: [], cell: {} };
  for (const k of l) {
    const c = k.opt.c ?? '';
    const s = k.opt.s ?? '';
    if (c && !g.cs.some((z) => z.c === c)) g.cs.push({ c, x: k.opt.x ?? tint(c) ?? '#8b8f94' });
    if (s && !g.ss.includes(s)) g.ss.push(s);
    g.cell[key(c, s)] = { id: k.id, p: k.price, st: k.stock, st0: k.stock, ph: k.photo, live: k.live };
  }
  return g;
}
/** كل سطر بالجدول: لون، مقاس، أو الاثنين */
const rows = (g: Grid): { c: string; x: string; s: string; k: string }[] => (g.cs.length ? g.cs : [{ c: '', x: '' }]).flatMap((c) => (g.ss.length ? g.ss : ['']).map((s) => ({ ...c, s, k: key(c.c, s) })));
export const least = (g: Grid): number => Math.min(...rows(g).flatMap((r) => (g.cell[r.k]?.live && g.cell[r.k]?.p ? [g.cell[r.k]!.p!] : [])), Infinity);
export function packGrid(g: Grid | null): Record<string, unknown>[] {
  if (!g) return [];
  const out = rows(g).flatMap((r) => {
    const x = g.cell[r.k];
    /* سطر مسدود وما انحفظ قبل: يعني هذا اللون ما عنده هذا المقاس */
    if (!x || (!x.id && !x.live)) return [];
    const t = [r.c, r.s].filter(Boolean).join('، ');
    if (!x.p) throw new Oops(`اكتب سعر ${t}`);
    return [{ ...(x.id ? { id: x.id } : {}), o: { ...(r.c ? { c: r.c, x: r.x } : {}), ...(r.s ? { s: r.s } : {}) }, p: x.p, st: x.st, st0: x.st0, ph: x.ph, live: x.live }];
  });
  if (!out.some((x) => x.live)) throw new Oops('خلي لون أو مقاس واحد شغّال على الأقل');
  if (out.length > MOST) throw new Oops(`لحد ${MOST} لون ومقاس للمادة. سد اللي ما عندك`);
  return out;
}
export const gridPics = (g: Grid | null): string[] => (g ? rows(g).flatMap((r) => g.cell[r.k]?.ph ?? []) : []);

/** لون أو مقاس جديد: ياخذ سعر اللي يشبهه، وأول لون ياخذ مكان السطر اللي بلا لون */
function grow(g: Grid, axis: 'c' | 's', v: string, x: string, base: number | null): Grid {
  const had = axis === 'c' ? g.cs.length : g.ss.length;
  const n: Grid = { cs: axis === 'c' ? [...g.cs, { c: v, x }] : g.cs, ss: axis === 's' ? [...g.ss, v] : g.ss, cell: { ...g.cell } };
  for (const r of rows(n)) {
    if (n.cell[r.k]) continue;
    const bare = key(axis === 'c' ? '' : r.c, axis === 's' ? '' : r.s);
    if (!had && n.cell[bare]) {
      n.cell[r.k] = n.cell[bare];
      delete n.cell[bare];
      continue;
    }
    const near = rows(g).find((z) => (axis === 'c' ? z.s === r.s : z.c === r.c) && g.cell[z.k]?.p);
    n.cell[r.k] = { p: (near && g.cell[near.k]?.p) ?? base, st: null, st0: null, ph: axis === 's' && near ? (g.cell[near.k]?.ph ?? null) : null, live: true };
  }
  return n;
}
function cut(g: Grid, axis: 'c' | 's', v: string): Grid | null {
  const last = (axis === 'c' ? g.cs : g.ss).length === 1;
  const n: Grid = { cs: axis === 'c' ? g.cs.filter((z) => z.c !== v) : g.cs, ss: axis === 's' ? g.ss.filter((z) => z !== v) : g.ss, cell: {} };
  if (!n.cs.length && !n.ss.length) return null;
  for (const r of rows(g)) {
    const x = g.cell[r.k];
    const mine = axis === 'c' ? r.c === v : r.s === v;
    if (!x || (mine && !last)) continue;
    n.cell[mine ? key(axis === 'c' ? '' : r.c, axis === 's' ? '' : r.s) : r.k] = x;
  }
  return n;
}

export function Variants({ g, set, base, unit, dir }: { g: Grid | null; set: (g: Grid | null) => void; base: number | null; unit: string; dir: string }) {
  const [c, setC] = useState('');
  const [x, setX] = useState('#8b8f94');
  const [s, setS] = useState('');
  const [open, setOpen] = useState(false);
  const up = useUpload(dir);
  const at: Grid = g ?? { cs: [], ss: [], cell: {} };
  const list = g ? rows(g) : [];
  const addC = (): void => {
    const v = c.trim();
    if (v && !at.cs.some((z) => same(z.c, v))) set(grow(at, 'c', v, x, base));
    setC('');
  };
  const addS = (): void => {
    /* «60×60، 80×80» مرة وحدة */
    let n = at;
    for (const v of s.split(/[،,\n]/).map((z) => z.trim())) if (v && !n.ss.some((z) => same(z, v))) n = grow(n, 's', v, '', base);
    if (n !== at) set(n);
    setS('');
  };
  const put = (k: string, v: Partial<Cell>): void => set({ ...at, cell: { ...at.cell, [k]: { ...(at.cell[k] ?? { p: base, st: null, st0: null, ph: null, live: false }), ...v } } });
  const enter = (f: () => void) => (e: React.KeyboardEvent): void => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    f();
  };
  if (!g && !open)
    return (
      <section className="sec vars">
        <h3>ألوان ومقاسات</h3>
        <p className="mut">إذا نفس المادة عندك بأكثر من لون أو مقاس، ضيفهم هنا والزبون يختار من صفحة وحدة.</p>
        <button type="button" className="btn ghost sm" onClick={() => setOpen(true)}>
          <Icon n="plus" />
          ضيف لون أو مقاس
        </button>
      </section>
    );
  const first = list.find((r) => at.cell[r.k]?.p);
  return (
    <section className="sec vars">
      <h3>ألوان ومقاسات</h3>
      <div className="axis">
        <label htmlFor="vc">الألوان</label>
        {at.cs.length ? (
          <ul>
            {at.cs.map((z) => (
              <li key={z.c}>
                <input type="color" aria-label={`درجة ${z.c}`} value={z.x} onChange={(e) => set({ ...at, cs: at.cs.map((y) => (y.c === z.c ? { ...y, x: e.target.value } : y)) })} />
                {z.c}
                <button type="button" aria-label={`شيل ${z.c}`} onClick={() => set(cut(at, 'c', z.c))}>
                  <Icon n="x" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="put">
          <input type="color" aria-label="درجة اللون الجديد" value={x} onChange={(e) => setX(e.target.value)} />
          <input
            id="vc"
            list="tints"
            value={c}
            maxLength={24}
            placeholder="أبيض، جوزي، فحمي"
            onChange={(e) => {
              setC(e.target.value);
              const t = tint(e.target.value);
              if (t) setX(t);
            }}
            onKeyDown={enter(addC)}
          />
          <datalist id="tints">
            {TINTS.map(([n]) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <button type="button" className="btn ghost sm" disabled={!c.trim()} onClick={addC}>
            ضيف اللون
          </button>
        </div>
      </div>
      <div className="axis">
        <label htmlFor="vs">المقاسات</label>
        {at.ss.length ? (
          <ul>
            {at.ss.map((z) => (
              <li key={z}>
                {z}
                <button type="button" aria-label={`شيل ${z}`} onClick={() => set(cut(at, 's', z))}>
                  <Icon n="x" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="put">
          <input id="vs" value={s} maxLength={120} placeholder="60×60، 80×80" onChange={(e) => setS(e.target.value)} onKeyDown={enter(addS)} />
          <button type="button" className="btn ghost sm" disabled={!s.trim()} onClick={addS}>
            ضيف المقاس
          </button>
        </div>
      </div>
      {list.length ? (
        <>
          <ul className="vt" aria-label="سعر ومخزون كل لون ومقاس">
            <li className="hd" aria-hidden="true">
              <span />
              <span>السعر لكل {unit}</span>
              <span>الباقي</span>
              <span>موجود</span>
            </li>
            {list.map((r) => {
              const z = at.cell[r.k];
              const t = [r.c, r.s].filter(Boolean).join('، ');
              const on = z?.live ?? false;
              return (
                <li key={r.k} data-off={!on || undefined}>
                  <span className="nm">
                    <button type="button" className="shot" disabled={up.busy} aria-label={z?.ph ? `بدّل صورة ${t}` : `صورة ${t}`} onClick={() => up.pick(false, ([ph]) => ph && put(r.k, { ph }))}>
                      {z?.ph ? <img src={media(z.ph)} alt="" width={44} height={44} /> : <Icon n="cam" />}
                      {r.c ? <i style={{ background: r.x }} /> : null}
                    </button>
                    <b>{t}</b>
                    {z?.ph ? (
                      <button type="button" className="tx" onClick={() => put(r.k, { ph: null })}>
                        شيل الصورة
                      </button>
                    ) : null}
                  </span>
                  <Num v={z?.p ?? null} set={(p) => put(r.k, { p })} label={`سعر ${t}`} unit="د.ع" />
                  <Num v={z?.st ?? null} set={(st) => put(r.k, { st })} dec ph="ما محدد" label={`الباقي من ${t}`} />
                  <Switch on={on} set={(live) => put(r.k, { live })} label={`${t} موجود`} />
                </li>
              );
            })}
          </ul>
          <div className="row">
            {list.length > 1 && first && list.some((r) => at.cell[r.k]?.p !== at.cell[first.k]!.p) ? (
              <button
                type="button"
                className="tx"
                onClick={() => {
                  const p = at.cell[first.k]!.p;
                  set({ ...at, cell: Object.fromEntries(Object.entries(at.cell).map(([k, v]) => [k, { ...v, p }])) });
                }}
              >
                خلي السعر {fmt(at.cell[first.k]!.p!)} للكل
              </button>
            ) : null}
          </div>
          <small className="mut">الصورة اختيارية: اللون اللي بلا صورة ياخذ صورة المادة. سد اللي ما عندك منه.</small>
        </>
      ) : null}
      {up.input}
    </section>
  );
}
