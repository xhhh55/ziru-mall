'use client';
// التوصيل: شنو ينتظر سائق، منو طالع، وكم بعهدة كل سائق
import { useRouter, useSearchParams } from 'next/navigation';
import { fmt, showPhone } from '@/lib/base';
import { useAct, useApp, useLoad, useMe } from '~/lib/app';
import { ago, OCOLS, wa, type OrderRow } from '~/lib/data';
import { db, must, rpc } from '~/lib/db';
import { ask, Btn, Empty, Head, Money, Wait } from './kit';
import { DriverPick, OrderSheet, Tag, type Driver } from './Order';
import Link from 'next/link';

export function Delivery() {
  const me = useMe();
  const { v } = useApp();
  const sp = useSearchParams();
  const router = useRouter();
  const [busy, run] = useAct();
  const dr = useLoad(() => rpc<Driver[]>('drivers'), [v.orders]);
  const q = useLoad(async () => must(await db().from('orders').select(OCOLS).in('status', ['ok', 'prep', 'ship']).order('created_at').limit(300)) as unknown as OrderRow[], [v.orders]);
  const show = (id: string | null): void => router.replace(id ? `/delivery/?id=${id}` : '/delivery/', { scroll: false });
  const again = (): void => {
    q.again();
    dr.again();
  };
  const row = (o: OrderRow) => (
    <li key={o.id}>
      <div className="nm">
        <button type="button" className="cover" onClick={() => show(o.id)}>
          {o.data.cust.addr}
        </button>
        <small>
          <bdi dir="ltr">{o.id}</bdi>، من {o.data.shopName}، {ago(o.created_at)}
        </small>
        {o.issue ? <small className="bad">ما گدر يوصّل: {o.issue}</small> : null}
      </div>
      <Money v={o.data.total} small />
      <Tag s={o.status} />
      <DriverPick o={o} l={dr.d ?? []} busy={busy} set={(uid) => void run(async () => { await rpc('give_order', { oid: o.id, uid }); again(); }, uid ? 'انطى للسائق ووصله إشعار' : 'انسحب من السائق')} />
    </li>
  );
  const none = dr.d && !dr.d.length;
  return (
    <>
      <Head t="التوصيل">
        {me.role === 'owner' ? (
          <Link className="btn ghost" href="/team/?add=driver">
            ضيف سائق
          </Link>
        ) : null}
      </Head>
      {none ? <p className="bar">بعد ماكو سواق. المحل يوصّل بنفسه، أو ضيف سائق وتطلعله لوحته: العنوان، الخريطة، والمبلغ.</p> : null}
      {dr.d?.length ? (
        <section>
          <h2 className="h2">السواق</h2>
          <ul className="drv">
            {dr.d.map((d) => (
              <li key={d.id} data-off={!d.active || undefined}>
                <div>
                  <b>{d.name}</b>
                  <a href={wa(d.phone)} target="_blank" rel="noopener noreferrer" dir="ltr">
                    {showPhone(d.phone)}
                  </a>
                </div>
                <p>
                  {d.active ? [d.todo ? `${fmt(d.todo)} ينتظر يستلمها` : '', d.out ? `${fmt(d.out)} وياه بالطريق` : ''].filter(Boolean).join('، ') || 'فارغ' : 'موقوف'}
                  <small>وصّل {fmt(d.done)} بآخر 30 يوم</small>
                </p>
                <p className="hold">
                  <Money v={d.held} />
                  <small>بعهدته</small>
                </p>
                <Btn
                  className="sm"
                  disabled={!d.held}
                  busy={busy}
                  onClick={async () => {
                    if (await ask({ t: `استلمت ${fmt(d.held)} د.ع من ${d.name}؟`, say: 'عهدته تتصفر، وتنكتب بالسجل باسمك.', yes: 'إي، استلمتها' })) void run(async () => { try { await rpc('settle', { uid: d.id, upto: d.held }); } finally { again(); } }, 'تصفّت العهدة');
                  }}
                >
                  استلمت منه
                </Btn>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <Wait q={q}>
        {(l) => {
          const wait = l.filter((o) => o.status !== 'ship' && !o.driver);
          const prob = l.filter((o) => o.issue);
          const rest = l.filter((o) => !wait.includes(o) && !prob.includes(o));
          return l.length ? (
            <>
              {prob.length ? (
                <section>
                  <h2 className="h2">بيها مشكلة</h2>
                  <ul className="dls">{prob.map(row)}</ul>
                </section>
              ) : null}
              {wait.length ? (
                <section>
                  <h2 className="h2">تنتظر سائق</h2>
                  <ul className="dls">{wait.map(row)}</ul>
                </section>
              ) : null}
              {rest.length ? (
                <section>
                  <h2 className="h2">عند السواق</h2>
                  <ul className="dls">{rest.map(row)}</ul>
                </section>
              ) : null}
            </>
          ) : (
            <Empty t="ماكو شي للتوصيل هسه" say="الطلب يطلع هنا أول ما المحل يقبله." />
          );
        }}
      </Wait>
      {sp.get('id') ? <OrderSheet key={sp.get('id')} id={sp.get('id')!} onClose={() => show(null)} changed={again} /> : null}
    </>
  );
}
