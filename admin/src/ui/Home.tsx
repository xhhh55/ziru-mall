'use client';
// اليوم: أول شي شنو ينتظرك، وبعده شلون ماشي الشغل
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { cnt, day, fmt } from '@/lib/base';
import { can, useAct, useApp, useLoad, useMe, type Me } from '~/lib/app';
import { bday, NEXT, OCOLS, STATUS, type OrderRow } from '~/lib/data';
import { db, must } from '~/lib/db';
import { Empty, Head, Money, Wait } from './kit';
import { Days } from './Chart';
import { OrderSheet, step } from './Order';
import { OrderTable } from './Orders';
import { back, stats, Vs } from './Reports';
import { Icon } from './Icon';

const nOrders = (n: number): string => cnt(n, 'طلب واحد', 'طلبين', 'طلبات', 'طلب');
/** اللي ينتظر: كل سطر رقم وفعل وصفحته. الصفر ما ينكتب */
function todo(m: Me): [string, string, string, boolean?][] {
  const n = m.n;
  const v = m.role === 'vendor';
  const l: [number | undefined, string, string, boolean?][] = [
    [n.late, 'طلبات متأخرة أكثر من ساعة بلا رد', '/orders/?t=new', true],
    [n.issue, 'توصيلات بيها مشكلة', v ? '/orders/?t=issue' : '/delivery/', true],
    [(n.new ?? 0) - (n.late ?? 0), 'طلبات جديدة تنتظر القبول', '/orders/?t=new'],
    [n.quotes, v ? 'زبائن ينتظرون سعرك' : 'تسعيرات بعد ما وصلها سعر', '/quotes/'],
    [v ? 0 : n.wait, 'طلبات مقبولة وبلا سائق', '/delivery/'],
    [n.tickets, v ? 'رسائل من الإدارة' : 'رسائل دعم بلا رد', '/support/'],
    [n.joins, 'محلات تريد تنضم', '/shops/'],
    [n.low, 'مواد خلصت أو باقي منها قليل', '/products/?t=low'],
  ];
  return l.filter((x) => (x[0] ?? 0) > 0).map(([a, b, h, bad]) => [fmt(a!), b, h, bad]);
}
/** المشكلة أول، بعدها الجديد الأقدم، والباقي */
const rank = (o: OrderRow): number => (o.issue ? 0 : o.status === 'new' ? 1 : 2);
export function Today() {
  const me = useMe();
  const { v } = useApp();
  const sp = useSearchParams();
  const router = useRouter();
  const [busy, run] = useAct();
  const seeOrders = me.role === 'vendor' || can(me, 'orders');
  const seeStats = me.role === 'vendor' || can(me, 'reports');
  const o = useLoad(async () => (seeOrders ? (must(await db().from('orders').select(OCOLS).in('status', ['new', 'ok', 'prep', 'ship']).order('created_at').limit(60)) as unknown as OrderRow[]).sort((a, b) => rank(a) - rank(b)).slice(0, 8) : null), [v.orders, seeOrders]);
  const st = useLoad(async () => (seeStats ? stats(back(13), bday(), null) : null), [v.orders, seeStats]);
  /* مواد نزلت من إكسل بلا صورة: مخفية لحد ما تتصوّر */
  const goods = me.role === 'vendor' || can(me, 'catalog');
  const bare = useLoad(async () => (goods ? ((await db().from('products').select('id', { count: 'exact', head: true }).is('img', null).is('photo', null)).count ?? 0) : 0), [v.products, goods]);
  const l = todo(me);
  if (bare.d) l.push([fmt(bare.d), 'مواد مخفية، تنتظر صورة', '/products/?t=pic']);
  const wk = st.d?.days.slice(7).reduce((s, d) => s + d.v, 0) ?? 0;
  const pw = st.d?.days.slice(0, 7).reduce((s, d) => s + d.v, 0) ?? 0;
  const show = (id: string | null): void => router.replace(id ? `/?id=${id}` : '/', { scroll: false });
  const boss = me.role !== 'vendor';
  return (
    <>
      <Head t={me.shop?.name ?? (me.name ? `هلا ${me.name}` : 'اليوم')} say={day(Date.now())} />
      {me.shop && !me.shop.live ? <p className="bar bad">محلك مخفي من الموقع هسه. راسل الإدارة حتى يرجع.</p> : null}
      {me.shop && me.n.products === 0 ? (
        <p className="bar">
          <span>محلك بعده فارغ. إذا بضاعتك مكتوبة بإكسل، ترفعها كلها مرة وحدة.</span>
          <Link className="btn y sm" href="/import/">
            ارفع بضاعتك
          </Link>
        </p>
      ) : null}
      <div className="today">
        <section className="todo" aria-labelledby="td">
          <h2 id="td">{l.length ? 'ينتظرك' : 'ماكو شي ينتظر. كلشي ماشي'}</h2>
          <ul>
            {l.map(([a, b, h, bad]) => (
              <li key={h + b}>
                <Link href={h} data-bad={bad}>
                  <span>{b}</span>
                  <b>{a}</b>
                  <Icon n="next" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {seeOrders ? (
          <section className="now">
            <h2>مبيعات اليوم</h2>
            <strong>
              <Money v={me.n.sales ?? 0} />
            </strong>
            <p>
              {me.n.today ? nOrders(me.n.today) : 'بعد ماكو طلب اليوم'}
              {me.n.open ? `، و${fmt(me.n.open)} شغّالة هسه` : ''}
            </p>
            {st.d ? (
              <p>
                آخر 7 أيام: <b>{fmt(wk)}</b> د.ع <Vs a={wk} b={pw} />
              </p>
            ) : null}
          </section>
        ) : null}
      </div>
      {seeOrders ? (
        <section>
          <header className="h2r">
            <h2 className="h2">الطلبات المفتوحة</h2>
            <Link href="/orders/">كل الطلبات</Link>
          </header>
          <Wait q={o} rows={3}>
            {(d) => (d?.length ? <OrderTable rows={d} boss={boss} show={show} busy={busy} next={(x) => void run(async () => { const n = NEXT[x.status]!; await step(x, n[0]); o.again(); }, `${x.id}: ${STATUS[NEXT[x.status]![0]]}`)} /> : <Empty t="ماكو طلب مفتوح" say="أول ما يطلب زبون يطلع هنا وحده، ويوصلك صوت وإشعار." />)}
          </Wait>
        </section>
      ) : null}
      {st.d ? <Days l={st.d.days} title="آخر 14 يوم" extra={<Link href="/reports/">التقارير</Link>} /> : null}
      {sp.get('id') ? <OrderSheet key={sp.get('id')} id={sp.get('id')!} onClose={() => show(null)} changed={o.again} /> : null}
    </>
  );
}
