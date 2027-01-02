'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { arr, fmt, obj, qty, showPhone, store, when } from '@/lib/base';
import { cancelOrder, orderCust, rate, STAGES, toast, useMall } from '@/lib/engine';
import type { Order } from '@/lib/types';
import { Empty, Price, Sheet } from './bits';
import { slotText } from './Checkout';
import { Icon } from './Icon';
import { Ping } from './Ping';
import { AskReturn, canReturn, Rets } from './Returns';

/** الفاتورة ورقة ترسلها أو تطبعها. الرسّام ينزل بس من ينضغط الزر */
function Bill({ o, demo }: { o: Order; demo: boolean }) {
  const { cat, cfg } = useMall();
  const [busy, setBusy] = useState(false);
  const go = async (): Promise<void> => {
    setBusy(true);
    try {
      const [{ bill }, { give, pdf }] = await Promise.all([import('@/lib/papers'), import('@/lib/pdf')]);
      const s = cat.shops.find((x) => x.id === o.shopId);
      const done = o.hist.find((h) => h.s === 'done')?.t;
      await give(
        `ZIRU-${o.id}.pdf`,
        await pdf(bill({ id: o.id, shop: o.shopName, shopSay: [s?.area, s?.phone && showPhone(s.phone)].filter(Boolean).join('، '), at: o.created, ...(done ? { done } : {}), status: o.status, items: o.items, fee: o.fee, total: o.total, cust: orderCust(o), ...(o.cp ? { cp: o.cp } : {}), ...(o.refund ? { refund: o.refund } : {}), demo }, cfg.rules)),
      );
    } catch (e) {
      console.warn(e);
      toast('الفاتورة ما طلعت. جرّب مرة ثانية');
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" className="btn k sm" disabled={busy} onClick={() => void go()}>
      {busy ? 'تتجهّز…' : 'الفاتورة PDF'}
    </button>
  );
}

const RT = ['سيئة', 'مو قدها', 'مقبولة', 'زينة', 'ممتازة'];
const RE: Record<string, string> = { twice: 'هاي المادة مقيّمة قبل', gone: 'المحل شال هاي المادة', denied: 'ما نلكى هذا الطلب بجهازك' };

function Rate({ o, id, name, close }: { o: Order; id: string; name: string; close: () => void }) {
  const [n, setN] = useState(0);
  const [t, setT] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title={`شلون طلعت ${name}؟`} close={close}>
      <div className="rate" role="radiogroup" aria-label="التقييم">
        {RT.map((x, i) => (
          <button type="button" key={x} role="radio" aria-checked={n === i + 1} aria-label={x} data-on={i < n || undefined} onClick={() => setN(i + 1)}>
            <Icon n="star" />
          </button>
        ))}
      </div>
      <p className="note">{n ? RT[n - 1] : 'اختار من نجمة لخمس'}</p>
      <label>
        رأيك، اختياري
        <textarea maxLength={300} rows={3} value={t} onChange={(e) => setT(e.target.value)} />
      </label>
      <button
        type="button"
        className="btn y wide"
        disabled={!n || busy}
        onClick={() => {
          setBusy(true);
          rate(o, id, n, t.trim())
            .then(() => toast('وصل تقييمك'))
            .catch((e: unknown) => toast(RE[(e as { code?: string }).code ?? ''] ?? 'ما انرسل، جرّب مرة ثانية'))
            .finally(close);
        }}
      >
        أرسل
      </button>
    </Sheet>
  );
}

function OrderCard({ o }: { o: Order }) {
  const [ask, setAsk] = useState(false);
  const [ret, setRet] = useState(false);
  const [r, setR] = useState<{ id: string; n: string } | null>(null);
  const at = STAGES.findIndex((s) => s[0] === o.status);
  const c = orderCust(o);
  const { cat } = useMall();
  const demo = o.local || !!cat.shops.find((s) => s.id === o.shopId)?.sample;
  return (
    <article className="order" data-s={o.status}>
      <header>
        <div>
          <h2>{o.shopName}</h2>
          <p>
            <bdi dir="ltr">{o.id}</bdi>، {when(o.created)}
          </p>
        </div>
        {demo ? <small>طلب تجربة لمحل نموذج</small> : null}
      </header>
      {o.status === 'cancel' ? (
        <p className="warn">الطلب ملغي{o.why ? `: ${o.why}` : ''}</p>
      ) : (
        <ol className="prog">
          {STAGES.map(([k, t], i) => (
            <li key={k} data-on={i <= at || undefined} aria-current={i === at ? 'step' : undefined}>
              {t}
            </li>
          ))}
        </ol>
      )}
      {o.drv ? (
        <p className="drv">
          <Icon n="truck" />
          <span>{o.drv.name} جاي بطلبك</span>
          {o.drv.phone ? (
            <a className="btn sm k" href={`tel:${o.drv.phone}`}>
              اتصل، <bdi dir="ltr">{showPhone(o.drv.phone)}</bdi>
            </a>
          ) : null}
        </p>
      ) : null}
      {o.edited ? <p className="note">المحل عدّل الكميات بعد ما أكد وياك، والمجموع انحسب من جديد.</p> : null}
      <ul>
        {o.items.map((i) => (
          <li key={i.i + i.r}>
            <span>{i.n}</span>
            <span>{qty(i.q, i.u)}</span>
            <b>{fmt(i.p * i.q)}</b>
            {o.status === 'done' && !o.local && !i.i.startsWith('q-') ? (
              o.rv[i.i] ? (
                <small>قيّمتها {fmt(o.rv[i.i]!)} من 5</small>
              ) : (
                <button type="button" className="lnk" onClick={() => setR({ id: i.i, n: i.n })}>
                  قيّمها
                </button>
              )
            ) : null}
          </li>
        ))}
      </ul>
      {o.status === 'cancel' ? null : (
        <dl className="osum">
          <div>
            <dt>التوصيل</dt>
            <dd>{o.fee ? fmt(o.fee) : 'مجاني'}</dd>
          </div>
          {o.cp ? (
            <div>
              <dt>
                خصم الكوبون <bdi dir="ltr">{o.cp.code}</bdi>
              </dt>
              <dd>
                <bdi dir="ltr">-{fmt(o.cp.off)}</bdi>
              </dd>
            </div>
          ) : null}
          {o.refund ? (
            <div>
              <dt>رجعلك</dt>
              <dd>{fmt(o.refund)}</dd>
            </div>
          ) : null}
        </dl>
      )}
      <Rets o={o} />
      <footer>
        {c ? (
          <p>
            {slotText(c.day, c.slot)}
            {c.addr ? `، ${c.addr}` : ''}
          </p>
        ) : null}
        <Price n={o.total} />
        {o.status === 'new' || o.status === 'ok' ? (
          <button type="button" className="btn k sm" onClick={() => setAsk(true)}>
            ألغِ الطلب
          </button>
        ) : null}
        {canReturn(o) ? (
          <button type="button" className="btn k sm" onClick={() => setRet(true)}>
            رجّع مادة
          </button>
        ) : null}
        {o.status === 'cancel' ? null : <Bill o={o} demo={demo} />}
        {o.local ? null : (
          <Link className="lnk" href={`/support/?o=${o.id}`}>
            {o.status === 'prep' ? 'تريد تلغي؟ راسلنا قبل ما يطلع' : 'عندك مشكلة بالطلب؟'}
          </Link>
        )}
      </footer>
      {ask ? (
        <Sheet title="تلغي هذا الطلب؟" close={() => setAsk(false)}>
          <p>المحل راح يشوف إنك لغيته.</p>
          <button
            type="button"
            className="btn y wide"
            onClick={() => {
              cancelOrder(o)
                .then(() => toast('انلغى الطلب'))
                .catch(() => toast('المحل بدأ يجهّزه، اتصل بيه حتى تلغيه'))
                .finally(() => setAsk(false));
            }}
          >
            ألغِ الطلب
          </button>
        </Sheet>
      ) : null}
      {ret ? <AskReturn o={o} close={() => setRet(false)} /> : null}
      {r ? <Rate o={o} id={r.id} name={r.n} close={() => setR(null)} /> : null}
    </article>
  );
}

export function Orders() {
  const { my, orders, cat } = useMall();
  const isNew = useSearchParams().has('new');
  const [bad, setBad] = useState<string[]>([]);
  useEffect(() => {
    if (isNew) setBad(arr(obj(store.get('tsh_last')).bad).map(String));
  }, [isNew]);
  const list = my.map((i) => orders[i]).filter((o): o is Order => !!o);
  if (!list.length) return <Empty title="ما عندك طلبات بعد" text="أول ما تطلب من أي محل، تتابع طلبك من هنا." />;
  const demo = new Set(cat.shops.filter((s) => s.sample).map((s) => s.id));
  const real = list.some((o) => !o.local && !demo.has(o.shopId));
  const sent = list.some((o) => !o.local);
  return (
    <div className="cart">
      <h1>طلباتي</h1>
      {isNew && list.some((o) => o.status === 'new') ? (
        <p className="okay" role="status">
          <Icon n="ok" />
          {real ? 'انرسل طلبك. المحل يتصل بيك حتى يأكد الموعد.' : sent ? 'هذا طلب تجربة لمحل نموذج: وصل لإدارة المول بس، وما تنرسل بضاعة.' : 'هذا طلب تجربة: المحلات نماذج للعرض، فما وصل لأحد.'}
        </p>
      ) : null}
      {bad.length ? <p className="warn">ما انرسل لـ{bad.join('، ')}. موادهم بقت بالسلة.</p> : null}
      {sent && list.some((o) => o.status !== 'done' && o.status !== 'cancel') ? <Ping t="نخبرك من يقبل المحل، ومن يطلع السائق." /> : null}
      {list.map((o) => (
        <OrderCard key={o.id} o={o} />
      ))}
    </div>
  );
}
