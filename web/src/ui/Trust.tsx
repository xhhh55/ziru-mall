'use client';
// الثقة: تقييم المحل، وتفاصيل كل شحنة بالسلة
import Link from 'next/link';
import { fmt } from '@/lib/base';
import type { Basket } from '@/lib/engine';
import { feeSpan } from '@/lib/zone';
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

/** تفاصيل توصيل محل واحد: الأجرة، الوقت، وأقل طلب. area فارغة = بعد ما نعرف منطقته */
export function Ship({ b, area }: { b: Basket; area: string }) {
  const { shop: s, sub } = b;
  const now = useNow();
  const [lo, hi] = feeSpan(s);
  const ask = !area.trim() && !!s.zones?.length;
  const by = now ? etaDay(s, now) : null;
  const miss = s.min && sub < s.min ? s.min - sub : 0;
  return (
    <dl className="ship">
      <div data-far={(!ask && b.far) || undefined}>
        <dt>
          <Icon n="truck" />
          أجرة التوصيل
        </dt>
        <dd>
          {ask ? (
            <>
              {hi === lo ? (lo ? `${fmt(lo)} د.ع` : 'مجاني') : lo ? `${fmt(lo)} إلى ${fmt(hi)} د.ع` : `مجاني إلى ${fmt(hi)} د.ع`}
              <small>حسب منطقتك</small>
            </>
          ) : b.far ? (
            `ما يوصل إلى ${area.trim()}`
          ) : b.fee ? (
            `${fmt(b.fee)} د.ع`
          ) : (
            'مجاني'
          )}
        </dd>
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
        <b>{fmt(b.sub + b.fee - (cut?.get(b.shop.id) ?? 0))}</b>
      </li>
    ))}
  </ul>
);
export { nRates };
