'use client';
// ألوان ومقاسات المادة: الاختيار بصفحتها، ونافذة الاختيار من أي زر إضافة بالموقع
import { useState } from 'react';
import { fmt, qty } from '@/lib/base';
import { optText, ranged } from '@/lib/catalog';
import { add, pick, setQty, toast, useMall, usePick, type Pick1 } from '@/lib/engine';
import type { Choice, Offer } from '@/lib/types';
import { Price, Sheet, Shot, Stepper } from './bits';
import { Icon } from './Icon';

interface Sel {
  c?: string;
  s?: string;
}
export interface OptState {
  l: Offer[];
  sel: Sel;
  /** الخيار الكامل، أو null إذا بعده ما كمّل */
  now: Offer | null;
  set: (s: Sel) => void;
}
const val = (o: Choice | undefined, k: 'c' | 's'): string => o?.[k] ?? '';
const all = (l: Offer[], k: 'c' | 's'): string[] => [...new Set(l.map((x) => val(x.o, k)))].filter((v, _i, a) => v || a.length > 1);
const fits = (x: Offer, s: Sel): boolean => (s.c === undefined || val(x.o, 'c') === s.c) && (s.s === undefined || val(x.o, 's') === s.s);

export function useOpt(x: Offer | undefined, first?: Offer): OptState {
  const { cat } = useMall();
  const l = (x && cat.kids.get(x.id)) ?? [];
  const from = (o: Offer | undefined): Sel => (o ? { c: val(o.o, 'c'), s: val(o.o, 's') } : {});
  /* null = بعده ما لمس شي، فالمختار هو اللي بالرابط */
  const [sel, set] = useState<Sel | null>(null);
  /* خيار واحد بس بالمحل: مختار وحده */
  const at = l.length === 1 ? from(l[0]) : (sel ?? from(first));
  const need = (['c', 's'] as const).filter((k) => all(l, k).length);
  const now = need.length && need.every((k) => at[k] !== undefined) ? (l.find((y) => fits(y, { ...(need.includes('c') && { c: at.c }), ...(need.includes('s') && { s: at.s }) })) ?? null) : null;
  return { l, sel: at, now, set };
}
/** شنو ناقص حتى يكمل الاختيار */
export const missing = (o: OptState): string => {
  const c = all(o.l, 'c').length > 0 && o.sel.c === undefined;
  const s = all(o.l, 's').length > 0 && o.sel.s === undefined;
  return c && s ? 'اختار اللون والمقاس' : c ? 'اختار اللون' : s ? 'اختار المقاس' : '';
};

export function Opts({ o }: { o: OptState }) {
  const { l, sel, set } = o;
  const row = (k: 'c' | 's', t: string) => {
    const vs = all(l, k);
    if (!vs.length) return null;
    const other = k === 'c' ? 's' : 'c';
    return (
      <fieldset className="opt">
        <legend>
          {t}
          {sel[k] ? <b>{sel[k]}</b> : null}
        </legend>
        <div>
          {vs.map((v) => {
            const same = l.filter((x) => val(x.o, k) === v);
            const here = same.filter((x) => sel[other] === undefined || val(x.o, other) === sel[other]);
            const hex = k === 'c' ? same.find((x) => x.o?.x)?.o?.x : undefined;
            /* اللون يبقى مفتوح حتى لو مقاسه المختار ما بيه، وساعتها المقاس ينفك */
            const out = (k === 'c' ? same : here).every((x) => x.st === 0);
            const on = sel[k] === v;
            return (
              <button
                type="button"
                key={v}
                aria-pressed={on}
                data-out={out || undefined}
                disabled={out && !on}
                onClick={() => set({ ...sel, [k]: v, ...(here.length ? {} : { [other]: undefined }) })}
              >
                {hex ? <i style={{ background: hex }} /> : null}
                {v || 'عادي'}
                {out ? <span className="vh">، خلص</span> : null}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  };
  return (
    <>
      {row('c', 'اللون')}
      {row('s', 'المقاس')}
    </>
  );
}

/** على البطاقة: دوائر الألوان، أو كم مقاس */
export function Dabs({ x }: { x: Offer }) {
  if (!x.vs || x.vs.length < 2) return null;
  const cs = [...new Map(x.vs.filter((v) => v.o.c).map((v) => [v.o.c!, v.o.x])).entries()];
  const ss = new Set(x.vs.map((v) => v.o.s).filter(Boolean)).size;
  const hex = cs.filter(([, h]) => h);
  return (
    <p className="dabs">
      {hex.length > 1 ? (
        <span role="img" aria-label={`الألوان: ${cs.map(([c]) => c).join('، ')}`}>
          {hex.slice(0, 5).map(([c, h]) => (
            <i key={c} style={{ background: h }} />
          ))}
          {hex.length > 5 ? <small>+{fmt(hex.length - 5)}</small> : null}
        </span>
      ) : cs.length > 1 ? (
        <small>{fmt(cs.length)} ألوان</small>
      ) : null}
      {ss > 1 ? <small>{fmt(ss)} مقاسات</small> : null}
    </p>
  );
}

function Box({ p }: { p: Pick1 }) {
  const { cat } = useMall();
  const { x } = p;
  const was = p.swap ? cat.byId.get(p.swap.id) : undefined;
  const o = useOpt(x, was?.par ? was : undefined);
  const [n, setN] = useState(p.q);
  const y = o.now ?? x;
  const miss = missing(o);
  const gone = o.now?.st === 0;
  const go = (): void => {
    if (!o.now || n <= 0) return;
    if (p.swap) {
      setQty(p.swap.space, p.swap.id, 0);
      add(o.now.id, n, true);
      toast(`صارت ${optText(o.now.o)}`);
    } else add(o.now.id, n);
    pick(null);
  };
  return (
    <Sheet title={x.n} close={() => pick(null)}>
      <div className="pk">
        <Shot x={y} sizes="130px" />
        <div>
          <Price n={y.p} u={y.u} was={y.w} from={!o.now && ranged(x)} />
          <small>{x.shop.name}</small>
          {o.now?.st !== undefined ? <small>{gone ? 'خلصت من المحل' : `باقي ${qty(o.now.st, x.u)}`}</small> : null}
        </div>
      </div>
      <Opts o={o} />
      <div className="qrow">
        <Stepper v={n} set={setN} label={`الكمية بال${x.u}`} />
        {o.now ? (
          <p>
            <small>{qty(n, x.u)}</small>
            <b>{fmt(Math.round(y.p * n))}</b> د.ع
          </p>
        ) : null}
      </div>
      <button type="button" className="btn y big wide" disabled={!o.now || gone || n <= 0} onClick={go}>
        {miss ? null : <Icon n="cart" />}
        {miss || (gone ? 'خلصت من المحل' : p.swap ? 'بدّلها' : 'أضف للسلة')}
      </button>
    </Sheet>
  );
}
export function Picker() {
  const p = usePick();
  return p ? <Box key={p.x.id + (p.swap?.id ?? '')} p={p} /> : null;
}
