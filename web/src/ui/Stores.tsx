'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useRef, type Ref } from 'react';
import { asset, still } from '@/lib/base';
import { look, SAMPLES, shopKind, uniq } from '@/lib/catalog';
import { enter } from '@/lib/door';
import { useMall } from '@/lib/engine';
import { face, own } from '@/lib/pics';
import type { Shop } from '@/lib/types';
import { Card } from './bits';
import { Icon } from './Icon';

/** واجهة المحل: حجر أبيض وبضاعته ورا الزجاج، والاسم ينكتب على اللوحة الفارغة */
export function Front({ s, eager }: { s: Shop; eager?: boolean }) {
  const { cfg } = useMall();
  const router = useRouter();
  const to = `/store/?id=${s.id}`;
  return (
    <Link className="front" href={to} onClick={(e) => enter(e, () => router.push(to), asset(`img/360/in-${look(s)}.webp`))} data-own={own(cfg, `face.${s.id}`) ? '' : undefined}>
      <img src={face(cfg, s)} width={800} height={1200} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" />
      <span className="sign">
        <b>{s.name}</b>
        <small>{shopKind(s)}</small>
      </span>
    </Link>
  );
}

/** قطعة من الشارع خلف نموذج الدخول، منظر بس. إذا المحلات قليلة تكمل ببنايات بلا أسماء */
export function Backdrop() {
  const { cat, cfg } = useMall();
  const l = cat.shops.slice(0, 5);
  return (
    <div className="bkd" aria-hidden="true">
      {SAMPLES.slice(l.length, 5).map((s) => (
        <div className="front" key={s.id}>
          <img src={asset(`img/f/${s.id}.webp`)} width={800} height={1200} alt="" loading="lazy" decoding="async" />
        </div>
      ))}
      {l.map((s) => (
        <div className="front" key={s.id} data-own={own(cfg, `face.${s.id}`) ? '' : undefined}>
          <img src={face(cfg, s)} width={800} height={1200} alt="" loading="lazy" decoding="async" />
          <span className="sign">
            <b>{s.name}</b>
          </span>
        </div>
      ))}
    </div>
  );
}

/** بدال الواجهة لحد ما توصل المحلات */
export const Ghosts = ({ n }: { n: number }) => (
  <>
    {Array.from({ length: n }, (_, i) => (
      <i className="front ghost" key={i} aria-hidden="true" />
    ))}
  </>
);
/** صف واجهات. محل أو محلين: كل واجهة ويا أول بضاعتها، حتى الصف يبقى مليان */
export function Fronts({ l, eager = 0, row }: { l: Shop[]; eager?: number; row?: Ref<HTMLDivElement> }) {
  const { cat, mode } = useMall();
  const few = l.length > 0 && l.length < 3;
  const goods = (s: Shop) =>
    uniq(
      cat,
      cat.items.filter((x) => x.shop.id === s.id && x.st !== 0),
    )
      .filter((x) => x.shop.id === s.id)
      .slice(0, l.length === 1 ? 3 : 1);
  return (
    <div className="street" ref={row} data-few={few || undefined} data-fit={(l.length > 2 && l.length < 5) || undefined} tabIndex={0} role="group" aria-label="واجهات المحلات">
      {!l.length && mode === 'wait' ? <Ghosts n={5} /> : null}
      {l.map((s, i) => (
        <Fragment key={s.id}>
          <Front s={s} eager={i < eager} />
          {few ? goods(s).map((x) => <Card key={x.id} x={x} />) : null}
        </Fragment>
      ))}
    </div>
  );
}

/** المحلات: الواجهات متلاصقة مثل شارع حقيقي */
export function Street({ t }: { t?: string }) {
  const { cat, mode } = useMall();
  const row = useRef<HTMLDivElement>(null);
  const move = (d: number): void => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.8, behavior: still() ? 'instant' : 'smooth' });
  if (!cat.shops.length && mode !== 'wait') return null;
  return (
    <section className="stores" aria-labelledby="st">
      <header className="hd">
        <h2 id="st">
          <Link href="/stores/">{t || 'المحلات'}</Link>
        </h2>
        {cat.shops.length > 4 ? (
          <div className="arr">
            <button type="button" aria-label="قبل" onClick={() => move(1)}>
              <Icon n="next" />
            </button>
            <button type="button" className="flip" aria-label="بعد" onClick={() => move(-1)}>
              <Icon n="next" />
            </button>
          </div>
        ) : null}
      </header>
      <Fronts l={cat.shops} eager={3} row={row} />
    </section>
  );
}
