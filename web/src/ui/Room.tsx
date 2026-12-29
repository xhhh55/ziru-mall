'use client';
// غرفة جاهزة تنضغط: كل نقطة قطعة تنباع، بسعرها ومحلها، وتنزل بالسلة من مكانها
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { asset, fmt, qty } from '@/lib/base';
import { add, inCart, toast, useMall } from '@/lib/engine';
import { ROOMS, spots, total, type Spot, type View } from '@/lib/rooms';
import { etaText, stars } from '@/lib/trust';
import { Price, Shot, Stars } from './bits';
import { Icon } from './Icon';

const room = (k: string, v: string): string => asset(`img/rm/${k}-${v}.webp`);

/** بطاقة صغيرة تنفتح يم النقطة */
function Pop({ s, shut }: { s: Spot; shut: () => void }) {
  const { home } = useMall();
  const n = inCart(s.x.id, home);
  const v = stars(s.x.shop);
  const e = etaText(s.x.shop);
  return (
    <div className="pop" role="group" aria-label={s.x.n}>
      <button type="button" className="x" aria-label="سد البطاقة" onClick={shut}>
        <Icon n="x" />
      </button>
      <Shot x={s.x} sizes="96px" />
      <div>
        <Link href={`/product/?id=${s.x.id}`}>{s.x.n}</Link>
        <Price n={s.x.p} u={s.x.u} was={s.x.w} />
        <small>
          {s.x.shop.name}، {s.x.shop.area}
        </small>
        {v ? <Stars r={v.r} n={v.n} small /> : null}
        {e ? <small>{e}</small> : null}
      </div>
      {s.area ? (
        <Link className="btn y" href="/calculator/">
          <Icon n="calc" />
          احسب كم تحتاج
        </Link>
      ) : (
        <button type="button" className="btn y" onClick={() => add(s.x.id)}>
          <Icon n="cart" />
          {n ? `بالسلة ${fmt(n)}، زيد` : 'أضف للسلة'}
        </button>
      )}
    </div>
  );
}

/** النقاط فوگ الصورة. الأب يعطي نسبة الصورة نفسها، فالمكان يبقى مضبوط بأي شاشة */
export function Dots({ l, on, set }: { l: Spot[]; on: string; set: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    const esc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') set('');
    };
    const out = (e: PointerEvent): void => {
      if (!(e.target as Element).closest('.pop,.dot,.rlist')) set('');
    };
    addEventListener('keydown', esc);
    addEventListener('pointerdown', out);
    return () => {
      removeEventListener('keydown', esc);
      removeEventListener('pointerdown', out);
    };
  }, [on, set]);
  const cur = l.find((s) => s.x.id === on);
  return (
    <div className="dotz" dir="ltr" ref={ref}>
      {l.map((s, i) => (
        <button
          type="button"
          key={s.x.id}
          className="dot"
          aria-expanded={on === s.x.id}
          aria-label={`${s.x.n}، ${fmt(s.x.p)} دينار`}
          style={{ left: `${s.at[0] * 100}%`, top: `${s.at[1] * 100}%`, '--i': i } as CSSProperties}
          onClick={() => set(on === s.x.id ? '' : s.x.id)}
        />
      ))}
      {cur ? (
        <div
          className="popw"
          dir="rtl"
          key={cur.x.id}
          data-x={cur.at[0] > 0.5 ? 'r' : 'l'}
          data-y={cur.at[1] > 0.5 ? 'b' : 't'}
          style={{ '--px': `${cur.at[0] * 100}%`, '--py': `${cur.at[1] * 100}%` } as CSSProperties}
        >
          <Pop s={cur} shut={() => set('')} />
        </div>
      ) : null}
    </div>
  );
}

/** أي لقطة تنفع هذي الشاشة: طولية للموبايل */
export function useTall(q = '(max-width: 640px)'): boolean {
  const [t, setT] = useState(false);
  useEffect(() => {
    const m = matchMedia(q);
    const f = (): void => setT(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [q]);
  return t;
}

export function RoomPic({
  k,
  eager,
  wide = 'w',
  alt = '',
  ready,
  sizes = '(max-width: 1180px) 100vw, 70vw',
}: {
  k: string;
  eager?: boolean;
  wide?: View;
  alt?: string;
  ready?: () => void;
  sizes?: string;
}) {
  /* الصورة ممكن تخلص قبل ما تشتغل الصفحة، فما نعتمد على onLoad وحده */
  const got = useCallback(
    (im: HTMLImageElement | null) => {
      if (im?.complete && im.naturalWidth) ready?.();
    },
    [ready],
  );
  return (
    <picture>
      <source media="(max-width: 640px)" srcSet={`${room(k, 't-s')} 540w, ${room(k, 't')} 1080w`} sizes={sizes.startsWith('(max-width: 640px)') ? '60vw' : '100vw'} width={1080} height={1350} />
      <img
        src={room(k, wide)}
        srcSet={`${room(k, `${wide}-s`)} 960w, ${room(k, wide)} ${wide === 'h' ? 1920 : 1680}w`}
        sizes={sizes}
        width={wide === 'h' ? 1920 : 1680}
        height={wide === 'h' ? 1010 : 1050}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'auto'}
        decoding="async"
        ref={got}
        onLoad={ready}
      />
    </picture>
  );
}

export function wholeRoom(l: Spot[], n: string): void {
  const p = l.filter((s) => !s.area);
  for (const s of p) add(s.x.id, s.q, true);
  toast(`قطع ${n} كلها صارت بالسلة`, { label: 'افتح السلة', run: () => location.assign(asset('cart/')) });
}

/** الغرفة وقائمتها: النقطة والسطر يأشرون على نفس القطعة */
export function Rooms({ first = 'salon', head, pick, title, only }: { first?: string; head?: boolean; pick?: (k: string) => void; title?: string; only?: string[] }) {
  const { cat } = useMall();
  const [k, setK] = useState(first);
  useEffect(() => setK(first), [first]);
  const [on, setOn] = useState('');
  const tall = useTall();
  const l = useMemo(() => spots(cat, k, tall ? 't' : 'w'), [cat, k, tall]);
  const r = ROOMS.find((x) => x.k === k) ?? ROOMS[0]!;
  const list = only ? ROOMS.filter((x) => only.includes(x.k)) : ROOMS;
  const go = (id: string): void => {
    setK(id);
    setOn('');
    pick?.(id);
  };
  const H = head ? 'h2' : 'h1';
  return (
    <section className="rooms" aria-labelledby="rm">
      <header className="hd">
        <div>
          <H id="rm">{head ? <Link href="/atelier/">{title || 'غرف جاهزة'}</Link> : 'غرف جاهزة'}</H>
          <p>كل قطعة بالصورة من محلات المول. اضغط أي نقطة وشوف سعرها ومحلها.</p>
        </div>
        {list.length > 1 ? (
          <div className="line" role="group" aria-label="الغرف">
            {list.map((x) => (
              <button type="button" key={x.k} aria-pressed={x.k === k} onClick={() => go(x.k)}>
                {x.n}
              </button>
            ))}
          </div>
        ) : null}
      </header>
      <div className="rwork">
        <figure key={k}>
          <RoomPic k={k} eager={!head} alt={`${r.n}. ${r.t}`} />
          <Dots l={l} on={on} set={setOn} />
        </figure>
        <div className="rlist">
          <h3>{r.n}</h3>
          <p>{r.t}</p>
          <ul>
            {l.map((s) => (
              <li key={s.x.id} data-on={on === s.x.id || undefined}>
                <button type="button" onClick={() => setOn(on === s.x.id ? '' : s.x.id)} aria-pressed={on === s.x.id}>
                  <Shot x={s.x} sizes="64px" />
                  <span>
                    <b>{s.x.n}</b>
                    <small>
                      {s.x.shop.name}
                      {s.q > 1 ? `، ${qty(s.q, s.x.u)}` : ''}
                    </small>
                  </span>
                  <Price n={s.x.p * s.q} u={s.area ? s.x.u : undefined} />
                </button>
              </li>
            ))}
          </ul>
          <footer>
            <p>
              <small>قطع الغرفة كلها</small>
              <Price n={total(l)} />
            </p>
            <button type="button" className="btn y wide" onClick={() => wholeRoom(l, r.n)}>
              <Icon n="cart" />
              أضف الغرفة للسلة
            </button>
            {l.some((s) => s.area) ? (
              <p className="note">
                الأرضية والحيطان على قد مساحتك، <Link href="/calculator/">احسبها هنا</Link>.
              </p>
            ) : null}
          </footer>
        </div>
      </div>
    </section>
  );
}
