'use client';
// الثقة: تقييم المحل، وتفاصيل كل شحنة بالسلة
import Link from 'next/link';
import { fmt } from '@/lib/base';
import type { Basket } from '@/lib/engine';
import { etaDay, etaText, nRates, stars } from '@/lib/trust';
import type { Shop } from '@/lib/types';
import { Stars, useNow } from './bits';
import { Icon } from './Icon';

/** تقييم المحل، أو سطر صريح إذا بعده ما عليه تقييم */
export function ShopRate({ s, small }: { s: Shop; small?: boolean }) {
  const v = stars(s);
  if (v) return <Stars r={v.r} n={v.n} small={small} />;
  return small ? null : <span className="norate">بعده ما عليه تقييم</span>;
}

/** تفاصيل توصيل محل واحد: الأجرة، الوقت، وأقل طلب */
export function Ship({ s, sub }: { s: Shop; sub?: number }) {
  const now = useNow();
  const by = now ? etaDay(s, now) : null;
  const miss = s.min && sub !== undefined && sub < s.min ? s.min - sub : 0;
  return (
    <dl className="ship">
      <div>
        <dt>
          <Icon n="truck" />
          أجرة التوصيل
        </dt>
        <dd>{s.fee ? `${fmt(s.fee)} د.ع` : 'مجاني'}</dd>
      </div>
      <div>
        <dt>
          <Icon n="clock" />
          الوقت المتوقع
        </dt>
        <dd>
          {s.eta === undefined ? (
            'المحل يتصل ويأكده'
          ) : s.eta === 0 ? (
            'نفس اليوم'
          ) : (
            <>
              {etaText(s)?.replace('يوصل ', '')}
              {by ? <small>لحد {by}</small> : null}
            </>
          )}
        </dd>
      </div>
      {s.min ? (
        <div data-miss={miss > 0 || undefined}>
          <dt>
            <Icon n="cart" />
            أقل طلب
          </dt>
          <dd>
            {fmt(s.min)} د.ع{miss ? <small>باقي {fmt(miss)}</small> : null}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

/** ملخص الدفع: كم تحضّر نقداً لكل سائق */
export const Cash = ({ g, cut }: { g: Basket[]; cut?: Map<string, number> }) => (
  <ul className="cash">
    {g.map((b) => (
      <li key={b.shop.id}>
        <Link href={`/store/?id=${b.shop.id}`}>{b.shop.name}</Link>
        <b>{fmt(b.sub + b.shop.fee - (cut?.get(b.shop.id) ?? 0))}</b>
      </li>
    ))}
  </ul>
);
export { nRates };
