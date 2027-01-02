'use client';
import { useState } from 'react';
import { fmt } from '@/lib/base';
import { DEPTS } from '@/lib/catalog';
import type { DeptKey } from '@/lib/types';
import { can, useAct, useApp, useLoad, useMe } from '~/lib/app';
import { bday, excel, shops } from '~/lib/data';
import { rpc } from '~/lib/db';
import { Btn, Head, Money, Seg, Wait } from './kit';
import { Days, Ranks, type Day } from './Chart';
import { Visits } from './Visits';
import { sectorName } from './Order';

interface Row {
  k: string;
  n: number;
  v: number;
}
export interface Stats {
  days: Day[];
  now: { n: number; v: number; fee: number; done: number; dv: number; people: number };
  was: { n: number; v: number; done: number; people: number };
  refund: { n: number; v: number };
  coupon: { n: number; v: number };
  cancel: number;
  cancelWas: number;
  back: number;
  hours: number | null;
  quotes: { n: number; of: number; won: number };
  status: Record<string, number>;
  sectors: Row[];
  shops: (Row & { id: string })[];
  depts: Row[];
  items: (Row & { id: string; q: number; u: string })[];
  areas: Row[];
  drivers: Row[] | null;
}
export const stats = (a: string, b: string, sid: string | null): Promise<Stats> => rpc<Stats>('stats', { a, b, sid });
/** قبل كم يوم ببغداد */
export const back = (n: number): string => bday(Date.now() - n * 864e5);
/** مقارنة بالفترة اللي قبلها. بلا نسبة إذا ماكو شي قبل */
export function Vs({ a, b, low }: { a: number; b: number; low?: boolean }) {
  if (!b) return null;
  const d = Math.round(((a - b) / b) * 100);
  if (!d) return <small>نفس الفترة قبلها</small>;
  return <small className={d > 0 !== !!low ? 'good' : 'bad'}>{`${d > 0 ? 'أعلى' : 'أقل'} بـ${fmt(Math.abs(d))}% من الفترة قبلها`}</small>;
}
type Span = '7' | '30' | '90' | '365' | 'x';
export function Reports() {
  const me = useMe();
  const boss = can(me, 'reports');
  const { v } = useApp();
  const [span, setSpan] = useState<Span>('30');
  const [from, setFrom] = useState(back(29));
  const [to, setTo] = useState(bday());
  const [shop, setShop] = useState('');
  const [busy, run] = useAct();
  const a = span === 'x' ? from : back(Number(span) - 1);
  const b = span === 'x' ? to : bday();
  const sl = useLoad(async () => (boss && can(me, 'catalog') ? shops() : []), [boss]);
  const q = useLoad(() => stats(a, b, shop || null), [a, b, shop, v.orders]);
  const down = (d: Stats): void =>
    void run(async () => {
      const part = (t: string, h: string[], l: (string | number)[][]): (string | number)[][] => [[t], h, ...l, []];
      await excel(`report-${a}-${b}`, 'التقرير', [
        ...part('الخلاصة', ['البند', 'الرقم'], [['من', a], ['إلى', b], ['الطلبات', d.now.n], ['المبيعات', d.now.v], ['منها توصيل', d.now.fee], ['واصلة', d.now.done], ['ملغية', d.cancel], ['مرتجعات', d.refund.n], ['رجع للزبائن', d.refund.v], ['طلبات بكوبون', d.coupon.n], ['خصم الكوبونات', d.coupon.v], ['زبائن', d.now.people], ['تسعيرات', d.quotes.n], ['تسعيرات صارت طلب', d.quotes.won]]),
        ...part('كل يوم', ['اليوم', 'الطلبات', 'المبيعات'], d.days.map((x) => [x.d, x.n, x.v])),
        ...part('المحلات', ['المحل', 'الطلبات', 'المبيعات'], d.shops.map((x) => [x.k, x.n, x.v])),
        ...part('المواد', ['المادة', 'الكمية', 'الوحدة', 'المبيعات'], d.items.map((x) => [x.k, x.q, x.u, x.v])),
        ...part('الأقسام', ['القسم', 'الطلبات', 'المبيعات'], d.depts.map((x) => [DEPTS[x.k as DeptKey] ?? x.k, x.n, x.v])),
        ...part('القطاعات', ['القطاع', 'الطلبات', 'المبيعات'], d.sectors.map((x) => [sectorName(x.k) || 'ما محدد', x.n, x.v])),
        ...part('المناطق', ['المنطقة', 'الطلبات', 'المبيعات'], d.areas.map((x) => [x.k, x.n, x.v])),
      ]);
    });
  return (
    <>
      <Head t="التقارير" say="المبيعات = كل الطلبات عدا الملغية، ويا أجرة التوصيل، وبعد الخصم واللي رجع.">
        <Btn className="ghost" i="save" disabled={!q.d} onClick={() => q.d && down(q.d)}>
          نزّلها إكسل
        </Btn>
        <Btn className="ghost" i="print" busy={busy} disabled={!q.d} onClick={() => q.d && void run(async () => (await import('~/lib/papers')).reportPdf({ d: q.d!, a, b, name: me.shop?.name ?? sl.d?.find((s) => s.id === shop)?.name ?? '' }))}>
          تقرير PDF
        </Btn>
      </Head>
      <div className="tools">
        <Seg
          l={[
            ['7', 'أسبوع'],
            ['30', 'شهر'],
            ['90', '3 أشهر'],
            ['365', 'سنة'],
            ['x', 'فترة'],
          ]}
          v={span}
          set={setSpan}
          label="الفترة"
        />
        {span === 'x' ? (
          <>
            <label className="dt">
              من
              <input type="date" value={from} min={bday(+new Date(to) - 399 * 864e5)} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
            </label>
            <label className="dt">
              إلى
              <input type="date" value={to} min={from} max={bday()} onChange={(e) => e.target.value && setTo(e.target.value)} />
            </label>
          </>
        ) : null}
        {sl.d?.length ? (
          <select aria-label="المحل" value={shop} onChange={(e) => setShop(e.target.value)}>
            <option value="">كل المحلات</option>
            {sl.d.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        ) : null}
      </div>
      <Wait q={q}>
        {(d) => (
          <div className="rep" aria-busy={q.busy || undefined}>
            <dl className="nums">
              <div className="big">
                <dt>المبيعات</dt>
                <dd>
                  <Money v={d.now.v} />
                  <Vs a={d.now.v} b={d.was.v} />
                </dd>
              </div>
              <div>
                <dt>الطلبات</dt>
                <dd>
                  {fmt(d.now.n)}
                  <Vs a={d.now.n} b={d.was.n} />
                </dd>
              </div>
              <div>
                <dt>معدل الطلب</dt>
                <dd>
                  {d.now.n ? <Money v={Math.round(d.now.v / d.now.n)} small /> : '0'}
                  {d.was.n ? <Vs a={d.now.n ? d.now.v / d.now.n : 0} b={d.was.v / d.was.n} /> : null}
                </dd>
              </div>
              <div>
                <dt>الزبائن</dt>
                <dd>
                  {fmt(d.now.people)}
                  <small>{d.back ? `${fmt(d.back)} رجعوا يشترون مرة ثانية` : 'كلهم أول مرة'}</small>
                </dd>
              </div>
              <div>
                <dt>الملغي</dt>
                <dd>
                  {fmt(d.cancel)}
                  <Vs a={d.cancel} b={d.cancelWas} low />
                </dd>
              </div>
              <div>
                <dt>أجور التوصيل</dt>
                <dd>
                  <Money v={d.now.fee} small />
                </dd>
              </div>
              <div>
                <dt>من الطلب لحد ما يوصل</dt>
                <dd>{d.hours == null ? <small>بعد ما وصل طلب بهالفترة</small> : d.hours < 48 ? `${fmt(d.hours)} ساعة` : `${fmt(Math.round((d.hours / 24) * 10) / 10)} يوم`}</dd>
              </div>
              <div>
                <dt>المرتجعات</dt>
                <dd>
                  {fmt(d.refund.n)}
                  <small>{d.refund.v ? `رجع ${fmt(d.refund.v)} د.ع` : 'ما رجعت فلوس بهالفترة'}</small>
                </dd>
              </div>
              <div>
                <dt>الكوبونات</dt>
                <dd>
                  {fmt(d.coupon.n)}
                  <small>{d.coupon.v ? `خصمت ${fmt(d.coupon.v)} د.ع` : 'ماكو طلب بكوبون'}</small>
                </dd>
              </div>
              <div>
                <dt>التسعيرات</dt>
                <dd>
                  {fmt(d.quotes.n)}
                  <small>{d.quotes.n ? `${fmt(d.quotes.of)} وصلها سعر، و${fmt(d.quotes.won)} صارت طلب` : 'ماكو تسعيرة بهالفترة'}</small>
                </dd>
              </div>
            </dl>
            <Days l={d.days} title="كل يوم" />
            <div className="grid2">
              {boss && !shop ? <Ranks t="المحلات" unit="د.ع" l={d.shops.map((x) => ({ k: x.k, v: x.v, say: `${fmt(x.n)} طلب` }))} none="ماكو محل باع بهالفترة" /> : null}
              <Ranks t="سكني، تجاري، خدمي" unit="د.ع" l={d.sectors.map((x) => ({ k: sectorName(x.k) || 'الزبون ما حدد', v: x.v, say: `${fmt(x.n)} طلب` }))} />
              <Ranks t="أكثر المواد مبيعاً" unit="د.ع" l={d.items.map((x) => ({ k: x.k, v: x.v, say: `${fmt(x.q)} ${x.u}` }))} />
              <Ranks t="الأقسام" unit="د.ع" l={d.depts.map((x) => ({ k: DEPTS[x.k as DeptKey] ?? x.k, v: x.v }))} />
              <Ranks t="مناطق الزبائن" unit="طلب" l={d.areas.map((x) => ({ k: x.k, v: x.n, say: `${fmt(x.v)} د.ع` }))} />
              {d.drivers?.length ? <Ranks t="السواق" unit="توصيلة" l={d.drivers.map((x) => ({ k: x.k, v: x.n }))} /> : null}
            </div>
          </div>
        )}
      </Wait>
      <Visits a={a} b={b} shop={shop} />
    </>
  );
}
