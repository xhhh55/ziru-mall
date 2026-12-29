'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import { asset, still } from '@/lib/base';
import { look, shopKind } from '@/lib/catalog';
import { enter } from '@/lib/door';
import { useMall } from '@/lib/engine';
import { face, own } from '@/lib/pics';
import type { Shop } from '@/lib/types';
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

/** قطعة من الشارع خلف نموذج الدخول، منظر بس */
export function Backdrop() {
  const { cat, cfg } = useMall();
  return (
    <div className="bkd" aria-hidden="true">
      {cat.shops.slice(0, 5).map((s) => (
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

/** المحلات: الواجهات متلاصقة مثل شارع حقيقي */
export function Street({ t }: { t?: string }) {
  const { cat } = useMall();
  const row = useRef<HTMLDivElement>(null);
  const move = (d: number): void => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.8, behavior: still() ? 'instant' : 'smooth' });
  return (
    <section className="stores" aria-labelledby="st">
      <header className="hd">
        <h2 id="st">
          <Link href="/stores/">{t || 'المحلات'}</Link>
        </h2>
        <div className="arr">
          <button type="button" aria-label="قبل" onClick={() => move(1)}>
            <Icon n="next" />
          </button>
          <button type="button" className="flip" aria-label="بعد" onClick={() => move(-1)}>
            <Icon n="next" />
          </button>
        </div>
      </header>
      <div className="street" ref={row} tabIndex={0} role="group" aria-label="واجهات المحلات">
        {cat.shops.map((s, i) => (
          <Front key={s.id} s={s} eager={i < 3} />
        ))}
      </div>
    </section>
  );
}
