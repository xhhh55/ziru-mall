'use client';
// الدعم: محادثات الزبائن والمحلات ويا الإدارة
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { showPhone, when } from '@/lib/base';
import { useAct, useApp, useLate, useLoad, useMe } from '~/lib/app';
import { ago, term, wa } from '~/lib/data';
import { db, must, rpc } from '~/lib/db';
import { Btn, Empty, Field, Head, Seek, Seg, Sheet, Wait } from './kit';
import { Icon } from './Icon';
import Link from 'next/link';

export const TOPIC: Record<string, string> = { order: 'طلب', product: 'منتج', deliver: 'توصيل', pay: 'دفع', shop: 'محل', other: 'شي ثاني' };
interface Ticket {
  id: number;
  shop_id: string | null;
  name: string;
  phone: string;
  order_id: string | null;
  topic: string;
  status: 'open' | 'wait' | 'done';
  last: string;
  updated_at: string;
}
interface Msg {
  id: number;
  us: boolean;
  who: string;
  body: string;
  created_at: string;
}
export function Support() {
  const me = useMe();
  const shop = me.role === 'vendor';
  const { v } = useApp();
  const sp = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState<'open' | 'wait' | 'done' | 'all'>(shop ? 'all' : 'open');
  const [q, setQ] = useState('');
  const [fresh, setFresh] = useState(false);
  const s = useLate(term(q));
  const l = useLoad(async () => {
    let r = db().from('tickets').select('id,shop_id,name,phone,order_id,topic,status,last,updated_at').order('updated_at', { ascending: tab === 'open' }).limit(100);
    if (tab !== 'all') r = r.eq('status', tab);
    if (s) r = r.or(`name.ilike.*${s}*,phone.ilike.*${s}*,order_id.ilike.*${s}*`);
    return must(await r) as Ticket[];
  }, [tab, s, v.tickets]);
  const id = Number(sp.get('id')) || 0;
  const one = useLoad(async () => (id ? (must(await db().from('tickets').select('id,shop_id,name,phone,order_id,topic,status,last,updated_at').eq('id', id).maybeSingle()) as Ticket | null) : null), [id, v.tickets]);
  const show = (x: number | null): void => router.replace(x ? `/support/?id=${x}` : '/support/', { scroll: false });
  const t = one.d?.id === id ? one.d : (l.d?.find((x) => x.id === id) ?? null);
  return (
    <>
      <Head t={shop ? 'راسل الإدارة' : 'الدعم'}>
        {shop ? (
          <Btn y i="plus" onClick={() => setFresh(true)}>
            رسالة جديدة
          </Btn>
        ) : null}
      </Head>
      <div className="chat" data-open={id || undefined}>
        <div className="inbox">
          {shop ? null : (
            <>
              <Seg
                l={[
                  ['open', 'تنتظر ردك', me.n.tickets],
                  ['wait', 'رديت عليها'],
                  ['done', 'خلصت'],
                  ['all', 'الكل'],
                ]}
                v={tab}
                set={setTab}
                label="المحادثات"
              />
              <Seek v={q} set={setQ} ph="الاسم، الموبايل، أو رقم الطلب" />
            </>
          )}
          <Wait q={l}>
            {(d) =>
              d.length ? (
                <ul>
                  {d.map((x) => (
                    <li key={x.id}>
                      <button type="button" aria-current={x.id === id || undefined} onClick={() => show(x.id)}>
                        <b>
                          {shop ? TOPIC[x.topic] : x.name}
                          {x.status === (shop ? 'wait' : 'open') ? <i className="new" aria-label="جديد" /> : null}
                        </b>
                        <span>{x.last}</span>
                        <small>
                          {shop ? '' : `${x.shop_id ? 'محل' : TOPIC[x.topic]}، `}
                          {ago(x.updated_at)}
                        </small>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty t={shop ? 'بعد ما راسلت الإدارة' : tab === 'open' ? 'ماكو رسالة تنتظر' : 'ماكو محادثات'} say={shop ? 'مشكلة بطلب، بالسعر، أو سؤال: اكتبها هنا وتوصل للإدارة هسه.' : undefined} />
              )
            }
          </Wait>
        </div>
        {t ? <Talk key={t.id} t={t} shop={shop} back={() => show(null)} again={() => { l.again(); one.again(); }} /> : <div className="talk nil">{id ? null : <p>اختار محادثة</p>}</div>}
      </div>
      {fresh ? <Fresh onClose={() => setFresh(false)} done={(x) => { setFresh(false); l.again(); show(x); }} /> : null}
    </>
  );
}
function Talk({ t, shop, back, again }: { t: Ticket; shop: boolean; back: () => void; again: () => void }) {
  const { v } = useApp();
  const [txt, setTxt] = useState('');
  const [busy, run] = useAct();
  const end = useRef<HTMLOListElement>(null);
  const m = useLoad(async () => must(await db().from('ticket_msgs').select('id,us,who,body,created_at').eq('ticket_id', t.id).order('id')) as Msg[], [t.id, v.tickets]);
  const n = m.d?.length;
  useEffect(() => {
    if (end.current) end.current.scrollTop = end.current.scrollHeight;
  }, [n]);
  const send = (): void => {
    const b = txt.trim();
    if (!b) return;
    void run(async () => {
      await rpc('say_ticket', { tid: t.id, txt: b });
      setTxt('');
      m.again();
      again();
    });
  };
  return (
    <section className="talk" aria-label={`محادثة ${t.name}`}>
      <header>
        <button type="button" className="ib prev" aria-label="ارجع للقائمة" onClick={back}>
          <Icon n="next" />
        </button>
        <div>
          <b>{shop ? 'الإدارة' : t.name}</b>
          <small>
            {TOPIC[t.topic]}
            {t.order_id ? (
              <>
                ،{' '}
                <Link href={`/orders/?id=${t.order_id}`}>
                  طلب <bdi dir="ltr">{t.order_id}</bdi>
                </Link>
              </>
            ) : null}
            {t.phone && !shop ? (
              <>
                ،{' '}
                <a href={wa(t.phone)} target="_blank" rel="noopener noreferrer" dir="ltr">
                  {showPhone(t.phone)}
                </a>
              </>
            ) : null}
          </small>
        </div>
        {shop ? null : (
          <Btn className="sm ghost" busy={busy} onClick={() => void run(async () => { await rpc('set_ticket', { tid: t.id, st: t.status === 'done' ? 'open' : 'done' }); again(); }, t.status === 'done' ? 'رجعت مفتوحة' : 'خلصت المحادثة')}>
            {t.status === 'done' ? 'افتحها' : 'خلصت'}
          </Btn>
        )}
      </header>
      <ol ref={end}>
        {m.d?.map((x) => (
          <li key={x.id} data-me={x.us !== shop || undefined}>
            <p>{x.body}</p>
            <small>
              {x.who}، {when(x.created_at)}
            </small>
          </li>
        ))}
      </ol>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          rows={2}
          aria-label="ردك"
          placeholder="اكتب ردك"
          maxLength={1000}
          value={txt}
          onChange={(e) => setTxt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send();
          }}
        />
        <Btn type="submit" y i="send" busy={busy} disabled={!txt.trim()}>
          ارسل
        </Btn>
      </form>
    </section>
  );
}
function Fresh({ onClose, done }: { onClose: () => void; done: (id: number) => void }) {
  const [topic, setTopic] = useState('order');
  const [order, setOrder] = useState('');
  const [body, setBody] = useState('');
  const [busy, run] = useAct();
  return (
    <Sheet
      title="رسالة للإدارة"
      onClose={onClose}
      dirty={!!body}
      foot={
        <Btn y i="send" busy={busy} disabled={body.trim().length < 5} onClick={() => void run(async () => done(await rpc<number>('open_ticket', { t: { topic, order: order.trim().toUpperCase(), body } })), 'وصلت للإدارة')}>
          ارسل
        </Btn>
      }
    >
      <div className="form">
        <Seg l={Object.entries(TOPIC)} v={topic} set={setTopic} label="الموضوع" wrap />
        {topic === 'order' || topic === 'deliver' || topic === 'pay' ? (
          <Field t="رقم الطلب" say="إذا يخص طلب">
            <input dir="ltr" maxLength={12} value={order} onChange={(e) => setOrder(e.target.value)} />
          </Field>
        ) : null}
        <Field t="شنو المشكلة؟">
          <textarea rows={5} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  );
}
