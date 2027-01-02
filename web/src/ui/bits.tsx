'use client';
// قطع مشتركة: بطاقة المنتج، السعر، العداد، النافذة
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode, type UIEvent } from 'react';
import { asset, fmt, latin } from '@/lib/base';
import { dims, groupOf, GROUPS, photo, plain, plainSet, ranged, shot, shotSet, srcSet, thumb } from '@/lib/catalog';
import { add, inCart, toggleFav, useMall } from '@/lib/engine';
import { deptPic, own } from '@/lib/pics';
import { nRates, tag } from '@/lib/trust';
import type { DeptKey, Offer } from '@/lib/types';
import { Icon } from './Icon';
import { Dabs } from './Opts';

export const Price = ({ n, u, was, from }: { n: number; u?: string; was?: number; from?: boolean }) => (
  <span className="price">
    {from ? <small>من </small> : null}
    <b>{fmt(Math.round(n))}</b> د.ع{u && u !== 'قطعة' ? <small> / {u}</small> : null}
    {was && was > n ? (
      <s>
        <span className="vh">بدل </span>
        {fmt(Math.round(was))}
      </s>
    ) : null}
  </span>
);

export function Pic({ x, big, alt = '', eager }: { x: Pick<Offer, 'im' | 'ph'>; big?: boolean; alt?: string; eager?: boolean }) {
  const [w, h] = dims(x.im);
  return <img src={big ? photo(x) : thumb(x)} srcSet={big ? undefined : srcSet(x)} width={w} height={h} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />;
}

/** صورة القسم: عريضة للشاشات الكبيرة وطولية للموبايل */
export function Scene({ k, eager, tallAt = '(max-width: 640px)', alt = '' }: { k: string; eager?: boolean; tallAt?: string; alt?: string }) {
  const { cat, cfg } = useMall();
  const src = own(cfg, `dept.${k}`) ?? (k.startsWith('x') ? deptPic(cfg, cat, k) : null);
  if (src) return <img src={src} width={1600} height={1000} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" data-own="" />;
  return (
    <picture>
      <source media={tallAt} srcSet={`${asset(`img/c/${k}-s.webp`)} 420w, ${asset(`img/c/${k}-t.webp`)} 810w`} sizes="(max-width: 900px) 50vw, 25vw" width={810} height={1080} />
      <img src={asset(`img/c/${k}-w.webp`)} width={1600} height={900} alt={alt} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" />
    </picture>
  );
}

export function Fav({ id, name }: { id: string; name: string }) {
  const { fav } = useMall();
  const on = fav.has(id);
  return (
    <button type="button" className="fav" aria-pressed={on} aria-label={`${on ? 'شيل من المفضلة' : 'ضيف للمفضلة'}: ${name}`} onClick={() => toggleFav(id)}>
      <Icon n={on ? 'heart' : 'heart0'} />
    </button>
  );
}

/** إضافة سريعة: حبّة تنفتح بكلمتها من يوصلها الماوس، وبعد الإضافة تعرض الكمية */
export function Plus({ x }: { x: Offer }) {
  const { home } = useMall();
  const n = inCart(x.id, home);
  return (
    <button type="button" className="plus" data-in={n > 0 || undefined} disabled={x.st === 0} aria-label={x.st === 0 ? `${x.n} خلصت` : `أضف ${x.n} للسلة`} onClick={() => add(x.id)}>
      {n > 0 ? <b key={n}>{fmt(n)}</b> : <Icon n="plus" />}
      <span>{n > 0 ? 'بالسلة، زيد' : 'أضف للسلة'}</span>
    </button>
  );
}

/** نجوم من ناس اشتروا فعلاً. بلا تقييم ما ينعرض شي */
export function Stars({ r, n, small }: { r: number; n?: number; small?: boolean }) {
  const v = Math.round(r * 10) / 10;
  return (
    <span className="rt" data-s={small || undefined}>
      <span className="stars" role="img" aria-label={`${fmt(v)} من 5`} style={{ '--v': `${(v / 5) * 100}%` } as React.CSSProperties}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Icon key={i} n="star" />
        ))}
        <i aria-hidden="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <Icon key={i} n="star" />
          ))}
        </i>
      </span>
      {n ? <small>{small ? `(${fmt(n)})` : `${fmt(v)} من ${nRates(n)}`}</small> : null}
    </span>
  );
}

/** وقت الجهاز بعد ما تصحى الصفحة، حتى صفحة البناء والمتصفح يتطابقون */
export function useNow(): number {
  const [t, setT] = useState(0);
  useEffect(() => setT(Date.now()), []);
  return t;
}

export function Badge({ x }: { x: Offer }) {
  const { cat } = useMall();
  const now = useNow();
  const t = tag(cat, x, now || x.c || 0);
  return t ? (
    <em className="tag" data-k={t.k}>
      {t.t}
    </em>
  ) : null;
}

const CARD = '(max-width: 900px) 46vw, (max-width: 1180px) 32vw, 340px';
/** صورة الاستوديو: خلفية وحدة لكل البضاعة */
export const Shot = ({ x, alt = '', eager, sizes = CARD }: { x: Pick<Offer, 'im' | 'ph'>; alt?: string; eager?: boolean; sizes?: string }) => (
  <img src={plain(x, true)} srcSet={plainSet(x)} sizes={sizes} width={720} height={900} alt={alt} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" />
);
/** نفس القطعة بمكانها: حايط وأرضية وشمس */
export const Live = ({ x, alt = '', eager, sizes = CARD }: { x: Pick<Offer, 'im' | 'ph'>; alt?: string; eager?: boolean; sizes?: string }) => (
  <img src={shot(x, true)} srcSet={shotSet(x)} sizes={sizes} width={864} height={1080} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
);

/** البطاقة: الصورة الثانية تنزل بس من يوصلها الزبون، حتى ما تاكل من النت */
/** بالموبايل الصورة الثانية تجي بالسحب، والنقطة تلحقها */
const slid = (e: UIEvent<HTMLElement>): void => void e.currentTarget.toggleAttribute('data-on', Math.abs(e.currentTarget.scrollLeft) > e.currentTarget.clientWidth / 2);
export function Card({ x, eager }: { x: Offer; eager?: boolean }) {
  const [two, setTwo] = useState(false);
  const more = !x.ph && !!x.im;
  const wake = more && !two ? () => setTwo(true) : undefined;
  return (
    <article className="card" onPointerEnter={wake} onTouchStart={wake} onFocus={wake}>
      <Link className="shot" href={`/product/?id=${x.id}`} tabIndex={-1} aria-hidden="true" data-two={two || undefined} onScroll={more ? slid : undefined}>
        <Shot x={x} eager={eager} />
        {more ? <span>{two ? <Live x={x} eager /> : null}</span> : null}
      </Link>
      {more ? (
        <i className="dots" aria-hidden="true">
          <i />
          <i />
        </i>
      ) : null}
      <div>
        <h3>
          <Link href={`/product/?id=${x.id}`}>{x.n}</Link>
        </h3>
        <Price n={x.p} u={x.u} was={x.w} from={ranged(x)} />
        <Dabs x={x} />
        {x.rn ? <Stars r={x.r ?? 0} n={x.rn} small /> : null}
        <small data-shop={x.st !== 0 || undefined}>{x.st === 0 ? 'خلصت من المحل' : `${x.shop.name}، ${x.shop.area}`}</small>
      </div>
      <Badge x={x} />
      <Plus x={x} />
      <Fav id={x.id} name={x.n} />
    </article>
  );
}
/** wait: كم بطاقة فارغة تحجز المكان لحد ما توصل البضاعة */
export function Grid({ l, children, eager = 0, wait = 0 }: { l: Offer[]; children?: ReactNode; eager?: number; wait?: number }) {
  const { cat, mode } = useMall();
  const n = wait && mode === 'wait' && !cat.items.length ? wait : 0;
  return (
    <div className="cards" aria-busy={!!n || undefined}>
      {children}
      {Array.from({ length: n }, (_, i) => (
        <article className="card ghost" key={i} aria-hidden="true">
          <i />
          <i />
          <i />
        </article>
      ))}
      {l.map((x, i) => (
        <Card key={x.id} x={x} eager={i < eager} />
      ))}
    </div>
  );
}

/** صورة صغيرة للقسم، وفرعه ياخذ صورة قسمه الرئيسي */
export function DeptShot({ k }: { k: string }) {
  const { cat, cfg } = useMall();
  const g = GROUPS.some((x) => x.k === k) ? k : groupOf(k as DeptKey).k;
  return <img src={deptPic(cfg, cat, g)} width={420} height={560} alt="" loading="lazy" decoding="async" />;
}
/** شريط الأقسام: نفسه بالسوق وبقائمة الموبايل */
export function Board({ now, done }: { now?: string; done?: () => void }) {
  const { cat } = useMall();
  /* أقسام قليلة: المفتوح ما ينعاد، والباقي ياخذ العرض كله */
  const few = cat.groups.length < 5;
  const l = few ? cat.groups.filter((g) => g.k !== now) : cat.groups;
  return (
    <ul className="board" data-few={few || undefined} style={{ '--n': l.length } as React.CSSProperties}>
      {l.map((g) => (
        <li key={g.k}>
          <Link onClick={done} href={`/market/?g=${g.k}`} aria-current={now === g.k || undefined}>
            {few ? <Scene k={g.k} tallAt="(max-width: 0px)" /> : <DeptShot k={g.k} />}
            <b>{g.n}</b>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Stepper({ v, set, label, step = 1 }: { v: number; set: (n: number) => void; label: string; step?: number }) {
  return (
    <div className="step" role="group" aria-label={label}>
      <button type="button" aria-label="نقّص" onClick={() => set(Math.max(0, +(v - step).toFixed(2)))}>
        <Icon n="minus" />
      </button>
      <input inputMode="decimal" aria-label={label} value={v} onChange={(e) => set(Math.max(0, Math.min(99999, Number(latin(e.target.value).replace(/[^\d.]/g, '')) || 0)))} />
      <button type="button" aria-label="زيد" onClick={() => set(+(v + step).toFixed(2))}>
        <Icon n="plus" />
      </button>
    </div>
  );
}

export function Sheet({ title, close, children, foot }: { title: string; close: () => void; children: ReactNode; foot?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} data-foot={foot ? '' : undefined} onClose={close} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div>
        <header>
          <h2>{title}</h2>
          <button type="button" className="x" aria-label="إغلاق" onClick={() => ref.current?.close()}>
            <Icon n="x" />
          </button>
        </header>
        {children}
        {foot ? <footer onClick={() => ref.current?.close()}>{foot}</footer> : null}
      </div>
    </dialog>
  );
}

export const Back = () => (
  <button type="button" className="back" aria-label="رجوع" onClick={() => (history.length > 1 ? history.back() : location.assign(`${process.env.NEXT_PUBLIC_BASE}/home/`))}>
    <Icon n="next" />
  </button>
);

export const Empty = ({ title, text, href = '/market/', cta = 'افتح السوق' }: { title: string; text: string; href?: string; cta?: string }) => (
  <>
    <section className="empty">
      <h1>{title}</h1>
      <p>{text}</p>
      <Link className="btn y" href={href}>
        {cta}
      </Link>
    </section>
    <Board />
  </>
);
