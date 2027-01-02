'use client';
// لوحة السائق: توصيلة بعد توصيلة، زر كبير لكل خطوة
import { useState } from 'react';
import { fmt, qty, showPhone, when } from '@/lib/base';
import { way } from '@/lib/geo';
import { fullAddr } from '@/lib/zone';
import { useAct, useApp, useLoad, useMe } from '~/lib/app';
import { bday, dayStart, OCOLS, SLOT, wa, type OrderRow } from '~/lib/data';
import { db, must, rpc } from '~/lib/db';
import { askText, Btn, Empty, Field, Head, Money, Num, Seg, Sheet, Wait } from './kit';
import { Icon } from './Icon';

/** الزبون حدد مكانه: الطريق إله بالضبط. ما حدد: بحث عن العنوان المكتوب */
export const map = (o: OrderRow): string => (o.data.cust.geo ? way(o.data.cust.geo) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddr(o.data.cust))}`);
export function Rides() {
  const me = useMe();
  const { v } = useApp();
  const [tab, setTab] = useState<'now' | 'done'>('now');
  const [pay, setPay] = useState<OrderRow | null>(null);
  const [busy, run] = useAct();
  const q = useLoad(async () => {
    const r = db().from('orders').select(OCOLS);
    return must(await (tab === 'now' ? r.in('status', ['new', 'ok', 'prep', 'ship']).order('given_at') : r.eq('status', 'done').gte('created_at', dayStart(bday(Date.now() - 6 * 864e5))).order('created_at', { ascending: false })).limit(100)) as unknown as OrderRow[];
  }, [tab, v.orders]);
  const l = [...(q.d ?? [])].sort((a, b) => Number(b.status === 'ship') - Number(a.status === 'ship'));
  return (
    <>
      <Head t="التوصيلات" say={me.name ? `هلا ${me.name}` : undefined} />
      <Seg
        l={[
          ['now', 'هسه', me.n.todo],
          ['done', 'وصّلتها'],
        ]}
        v={tab}
        set={setTab}
        label="التوصيلات"
      />
      <Wait q={q}>
        {() =>
          l.length ? (
            <ul className="rides">
              {l.map((o) => (
                <li key={o.id} data-s={o.status}>
                  <header>
                    <h2>{o.data.cust.addr}</h2>
                    <Money v={o.data.total} />
                  </header>
                  <p>
                    {o.data.cust.name}
                    {o.data.cust.floor ? `، الطابق ${o.data.cust.floor}` : ''}
                    <small>
                      {o.data.cust.day ? when(o.data.cust.day).split('،')[0] : 'أي يوم'}، {SLOT[o.data.cust.slot] ?? 'أي وقت'}
                    </small>
                  </p>
                  {o.data.cust.note ? <blockquote>{o.data.cust.note}</blockquote> : null}
                  <details>
                    <summary>
                      تستلم من {o.data.shopName}، طلب <bdi dir="ltr">{o.id}</bdi>
                    </summary>
                    <ul>
                      {o.data.items.map((i, n) => (
                        <li key={n}>
                          {i.n}: {qty(i.q, i.u)}
                        </li>
                      ))}
                    </ul>
                  </details>
                  {o.issue ? <p className="bar bad">كتبت: {o.issue}</p> : null}
                  {tab === 'now' ? (
                    <>
                      <div className="row">
                        <a className="btn ghost sm" href={`tel:${o.data.cust.phone}`}>
                          <Icon n="tel" />
                          {showPhone(o.data.cust.phone)}
                        </a>
                        <a className="btn ghost sm" href={wa(o.data.cust.phone)} target="_blank" rel="noopener noreferrer">
                          <Icon n="chat" />
                          واتساب
                        </a>
                        <a className="btn ghost sm" href={map(o)} target="_blank" rel="noopener noreferrer">
                          <Icon n="pin" />
                          {o.data.cust.geo ? 'الطريق لبابه' : 'دوّر العنوان'}
                        </a>
                      </div>
                      {o.status === 'ship' ? (
                        <footer>
                          <Btn y className="big" busy={busy} onClick={() => setPay(o)}>
                            وصل، استلمت الفلوس
                          </Btn>
                          <button
                            type="button"
                            className="tx"
                            disabled={busy}
                            onClick={async () => {
                              const w = await askText({ t: 'ما گدرت توصّله؟', say: 'السبب يوصل للإدارة والمحل، والطلب يبقى وياك.', yes: 'ارسل', no: 'رجوع', field: 'السبب', quick: ['الزبون ما يرد', 'العنوان غلط', 'أجّله الزبون', 'رفض يستلم'], need: true });
                              if (w) void run(async () => { await rpc('drive', { oid: o.id, st: 'back', why: w }); q.again(); }, 'وصل السبب للإدارة');
                            }}
                          >
                            ما گدرت أوصّله
                          </button>
                        </footer>
                      ) : (
                        <Btn y className="big" busy={busy} disabled={o.status === 'new'} onClick={() => void run(async () => { await rpc('drive', { oid: o.id, st: 'ship' }); q.again(); }, 'بالطريق، والزبون وصله خبر')}>
                          {o.status === 'new' ? 'ينتظر المحل يقبله' : 'استلمته من المحل'}
                        </Btn>
                      )}
                    </>
                  ) : (
                    <small className="mut">
                      استلمت {fmt(o.cash ?? 0)} د.ع{o.settled_at ? '، وسلمتها' : ''}
                    </small>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Empty t={tab === 'now' ? 'ماكو توصيلات هسه' : 'بعد ما وصّلت شي هالأسبوع'} say={tab === 'now' ? 'من تنطيك الإدارة توصيلة، يوصلك إشعار وتطلع هنا.' : undefined} />
          )
        }
      </Wait>
      {pay ? <Paid o={pay} onClose={() => setPay(null)} done={q.again} /> : null}
    </>
  );
}
function Paid({ o, onClose, done }: { o: OrderRow; onClose: () => void; done: () => void }) {
  const [got, setGot] = useState<number | null>(o.data.total);
  const [why, setWhy] = useState('');
  const [busy, run] = useAct();
  const off = got !== o.data.total;
  return (
    <Sheet
      title="كم استلمت؟"
      say={`${o.data.cust.name}، المطلوب ${fmt(o.data.total)} د.ع`}
      onClose={onClose}
      foot={
        <Btn y className="big" busy={busy} disabled={got === null || (off && why.trim().length < 3)} onClick={() => void run(async () => { await rpc('drive', { oid: o.id, st: 'done', got, why }); done(); onClose(); }, 'تم، عاشت إيدك')}>
          أكّد التوصيل
        </Btn>
      }
    >
      <div className="form">
        <Field t="المبلغ">
          <Num v={got} set={setGot} unit="د.ع" />
        </Field>
        {off ? (
          <Field t="ليش مو نفس المبلغ؟">
            <textarea rows={2} maxLength={150} value={why} onChange={(e) => setWhy(e.target.value)} />
          </Field>
        ) : null}
      </div>
    </Sheet>
  );
}
/** شنو بعهدته ولازم يسلّمه */
export function Cash() {
  const me = useMe();
  const { v } = useApp();
  const q = useLoad(async () => must(await db().from('orders').select(OCOLS).not('cash', 'is', null).order('created_at', { ascending: false }).limit(200)) as unknown as OrderRow[], [v.orders]);
  return (
    <>
      <Head t="العهدة" />
      <p className="hero">
        <Money v={me.n.held ?? 0} />
        <small>بعهدتك لحد ما تسلّمها للإدارة</small>
      </p>
      <Wait q={q}>
        {(l) =>
          l.length ? (
            <ul className="its">
              {l.map((o) => (
                <li key={o.id}>
                  <div>
                    <b>{o.data.cust.name}</b>
                    <small>
                      <bdi dir="ltr">{o.id}</bdi>، {o.data.shopName}
                    </small>
                  </div>
                  <span>{o.settled_at ? 'سلمتها' : 'بعهدتك'}</span>
                  <span className="amt">{fmt(o.cash ?? 0)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty t="بعد ما استلمت فلوس" />
          )
        }
      </Wait>
    </>
  );
}
