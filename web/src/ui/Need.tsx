'use client';
// حساب سريع بصفحة المنتج: قياس الغرفة، زايد 10% للقص، والكمية تنزل بالعداد وحدها
import { useEffect, useState } from 'react';
import { fmt, num, obj, store } from '@/lib/base';
import { need } from '@/lib/calc';
import type { Offer } from '@/lib/types';
import { Stepper } from './bits';

const WASTE = 10;
export function Need({ x, set }: { x: Offer; set: (n: number) => void }) {
  const kind = need(x, 1, WASTE)?.kind;
  const [l, setL] = useState(5);
  const [w, setW] = useState(4);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const r = obj(obj(store.get('zm_calc')).r);
    if (r.l) {
      setL(num(r.l, 0.5, 40));
      setW(num(r.w, 0.5, 40));
    }
  }, []);
  if (!kind) return null;
  const m = Math.round(l * w * 100) / 100;
  const r = need(x, m, WASTE)!;
  const put = (a: number, b: number): void => {
    setL(a);
    setW(b);
    setOn(true);
    const q = need(x, a * b, WASTE);
    if (q) set(q.q);
  };
  return (
    <section className="need" aria-label="كم تحتاج">
      <h2>كم تحتاج؟</h2>
      <div>
        <label>
          {kind === 'wall' ? 'طول الحايط، م' : 'طول الغرفة، م'}
          <Stepper v={l} step={0.5} label="الطول بالمتر" set={(n) => put(num(n, 0, 40), w)} />
        </label>
        <label>
          {kind === 'wall' ? 'ارتفاعه، م' : 'عرضها، م'}
          <Stepper v={w} step={0.5} label="العرض بالمتر" set={(n) => put(l, num(n, 0, 40))} />
        </label>
      </div>
      <p aria-live="polite">
        <span>
          {fmt(m)} م² {r.extra}
        </span>
        <b>{r.text}</b>
      </p>
      {on ? null : (
        <button type="button" className="btn" onClick={() => put(l, w)}>
          خليها بالعداد
        </button>
      )}
    </section>
  );
}
