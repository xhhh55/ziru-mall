'use client';
// الزيارات: كم واحد دخل، من وين، وشنو شاف. عدّ بس، بلا تتبع لأي شخص
import { day, fmt } from '@/lib/base';
import { useLoad } from '~/lib/app';
import { rpc } from '~/lib/db';
import { Empty, Wait } from './kit';
import { Days, Ranks } from './Chart';
import { Vs } from './Reports';

interface KN {
  k: string;
  n: number;
}
interface Mall {
  since: string | null;
  days: { d: string; n: number; p: number }[];
  in: number;
  was: number;
  see: number;
  buys: number;
  pages: KN[];
  from: KN[];
  on: { phone?: number; desk?: number };
  shops: KN[];
  items: KN[];
}
interface One {
  since: string | null;
  days: { d: string; n: number }[];
  see: number;
  was: number;
  items: KN[];
}
const FROM: Record<string, string> = { direct: 'كتب العنوان أو من إشعار', link: 'رابط بموقع ثاني', google: 'گوگل', facebook: 'فيسبوك', instagram: 'انستغرام', tiktok: 'تيك توك', whatsapp: 'واتساب', telegram: 'تلگرام', snapchat: 'سناب شات', youtube: 'يوتيوب' };
const PAGE: Record<string, string> = { gate: 'البوابة', home: 'الرئيسية', market: 'السوق والأقسام', stores: 'كل المحلات', store: 'صفحة محل', product: 'صفحة مادة', cart: 'السلة', checkout: 'إتمام الطلب', orders: 'طلباتي', account: 'حساب الزبون', support: 'الدعم', sector: 'جهّز مشروعك', quote: 'اطلب تسعيرة', atelier: 'الأتيليه', calculator: 'الحاسبة', legal: 'الشروط', studio: 'صوّر غرفتك' };
const pct = (a: number, b: number): number => (b ? Math.round((a / b) * 1000) / 10 : 0);

export function Visits({ a, b, shop }: { a: string; b: string; shop: string }) {
  const q = useLoad(() => rpc<Mall | One>('visits', { a, b, sid: shop || null }), [a, b, shop]);
  return (
    <section className="visits">
      <h2 className="h2">الزيارات</h2>
      <Wait q={q} rows={3}>
        {(d) => {
          if (!d.since) return <Empty t="العدّاد بعده ما سجّل ولا زيارة" say="يعدّ كم مرة انفتح الموقع وشنو انشاف، بلا ما يعرف منو الزائر." />;
          const late = d.since > a ? <p className="mut">العدّاد بدا يوم {day(Date.parse(`${d.since}T12:00:00+03:00`))}، فالأيام قبله فارغة.</p> : null;
          if (!('in' in d))
            return (
              <>
                <dl className="nums three">
                  <div>
                    <dt>انفتح محلك أو مادة منه</dt>
                    <dd>
                      {fmt(d.see)}
                      <Vs a={d.see} b={d.was} />
                    </dd>
                  </div>
                </dl>
                {late}
                <Days l={d.days.map((x) => ({ d: x.d, v: x.n, n: 0 }))} title="كل يوم" names={{ v: ['المشاهدات', 'مشاهدة'] }} />
                <div className="grid2">
                  <Ranks t="أكثر موادك مشاهدة" unit="مشاهدة" l={d.items.map((x) => ({ k: x.k, v: x.n }))} />
                </div>
              </>
            );
          const phone = pct(d.on.phone ?? 0, (d.on.phone ?? 0) + (d.on.desk ?? 0));
          return (
            <>
              <dl className="nums three">
                <div>
                  <dt>زيارة للموقع</dt>
                  <dd>
                    {fmt(d.in)}
                    <Vs a={d.in} b={d.was} />
                  </dd>
                </div>
                <div>
                  <dt>طلبوا</dt>
                  <dd>
                    {fmt(pct(d.buys, d.in))}%<small>{fmt(d.buys)} زبون طلب</small>
                  </dd>
                </div>
                <div>
                  <dt>من الموبايل</dt>
                  <dd>
                    {fmt(phone)}%<small>{d.in ? `كل زيارة تشوف ${fmt(Math.round((d.see / d.in) * 10) / 10)} صفحة بالمعدل` : ''}</small>
                  </dd>
                </div>
              </dl>
              {late}
              <Days l={d.days.map((x) => ({ d: x.d, v: x.n, n: x.p }))} title="كل يوم" names={{ v: ['الزيارات', 'زيارة'], n: ['الصفحات', 'صفحة'] }} />
              <div className="grid2">
                <Ranks t="من وين يجون" unit="زيارة" l={d.from.map((x) => ({ k: FROM[x.k] ?? x.k, v: x.n }))} />
                <Ranks t="شنو يفتحون" unit="مرة" l={d.pages.map((x) => ({ k: PAGE[x.k] ?? x.k, v: x.n }))} />
                <Ranks t="أكثر المحلات مشاهدة" unit="مرة" l={d.shops.map((x) => ({ k: x.k, v: x.n }))} none="بعد ما انفتح محل بهالفترة" />
                <Ranks t="أكثر المواد مشاهدة" unit="مرة" l={d.items.map((x) => ({ k: x.k, v: x.n }))} none="بعد ما انفتحت مادة بهالفترة" />
              </div>
            </>
          );
        }}
      </Wait>
    </section>
  );
}
