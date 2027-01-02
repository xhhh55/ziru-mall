'use client';
// التسعيرات: الزبون كتب مشروعه. المحل يحط سعره على كل مادة، والإدارة تشوف الكل وتوزع
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { arr, cnt, day, fmt, nItems, obj, qty, showPhone } from '@/lib/base';
import { cleanBase, cleanOffer, cleanQuote, DUES, sumOf, titleOf, type QBase, type QOffer, type QPrice, type Quote } from '@/lib/quotes';
import { can, useAct, useApp, useLate, useLoad, useMe } from '~/lib/app';
import { ago, shops, wa } from '~/lib/data';
import { db, must, Oops, rpc } from '~/lib/db';
import { ask, Btn, copy, Empty, Field, Head, Money, Num, Pager, Seek, Seg, Sheet, Switch, Wait } from './kit';
import { siteGet, siteSet } from './Ads';
import { Icon } from './Icon';
import { sectorName } from './Order';

type Tab = 'new' | 'live' | 'done' | 'past';
interface ToShop {
  id: string;
  name: string;
  phone: string;
  seen: number | null;
  pass: boolean;
  acct: boolean;
}
/** عند المحل: عرضه بس، بلا اسم الزبون ورقمه */
type Row = QBase & Partial<Pick<Quote, 'name' | 'phone' | 'offers' | 'orders' | 'to'>> & { mine: QOffer | null; pass: boolean; order: string; shops: ToShop[] };
const row = (v: unknown): Row | null => {
  const o = obj(v);
  const q = 'phone' in o ? cleanQuote(v) : cleanBase(v);
  return q
    ? {
        ...q,
        mine: cleanOffer(o.mine),
        pass: o.pass === true,
        order: typeof o.order === 'string' ? o.order : '',
        shops: arr(o.shops)
          .map(obj)
          .map((s) => ({ id: String(s.id), name: String(s.name), phone: String(s.phone ?? ''), seen: s.seen ? Number(s.seen) : null, pass: s.pass === true, acct: s.acct === true })),
      }
    : null;
};
/** نفس كلمة الخطأ تعني شي ثاني بالطلبات */
const call = async <T,>(f: string, a: Record<string, unknown>): Promise<T> => {
  try {
    return await rpc<T>(f, a);
  } catch (e) {
    if ((e as { message?: string }).message === 'late') throw new Oops('هاي التسعيرة انحسمت أو انسدت');
    throw e;
  }
};
const SIZE = 30;
const nOff = (n: number): string => cnt(n, 'عرض واحد', 'عرضين', 'عروض', 'عرض');
const due = (q: QBase): string => DUES.find(([k]) => k === q.due)?.[1] ?? '';

export function Quotes() {
  const me = useMe();
  const boss = can(me, 'orders');
  const { v } = useApp();
  const sp = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('new');
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const s = useLate(q.trim());
  const l = useLoad(async () => {
    const r = obj(await rpc('quotes_desk', { tab: s ? 'all' : tab, find: s, skip: at * SIZE }));
    return { n: Number(r.n) || 0, rows: arr(r.rows).map(row).filter((x): x is Row => !!x) };
  }, [tab, s, at, v.quotes]);
  const show = (id: string | null): void => router.replace(id ? `/quotes/?id=${id}` : '/quotes/', { scroll: false });
  const id = sp.get('id');
  const tabs: [Tab, string, number?][] = boss
    ? [
        ['new', 'بلا سعر', me.n.quotes],
        ['live', 'وصلها سعر'],
        ['done', 'صارت طلب'],
        ['past', 'مسدودة'],
      ]
    : [
        ['new', 'تنتظر سعرك', me.n.quotes],
        ['live', 'رسلت سعرك'],
        ['done', 'اختارك الزبون'],
        ['past', 'القديمة'],
      ];
  return (
    <>
      <Head t="التسعيرات" say={boss ? 'زبون كتب مشروعه وينتظر أسعار المحلات.' : 'زبون يحتاج مواد من شغلك. ارسل سعرك، وإذا اختارك يوصلك الطلب باسمه ورقمه.'} />
      {boss && can(me, 'site') ? <Hand /> : null}
      <Seg l={tabs} v={tab} set={(k) => { setAt(0); setTab(k); }} label="حالة التسعيرة" />
      <div className="tools">
        <Seek v={q} set={(x) => { setAt(0); setQ(x); }} ph={boss ? 'رقمها، الاسم، الموبايل، أو المنطقة' : 'رقم التسعيرة أو المنطقة'} />
      </div>
      <Wait q={l}>
        {(d) =>
          d.rows.length ? (
            <>
              <ul className="qts">
                {d.rows.map((x) => (
                  <li key={x.id}>
                    <button type="button" className="cover" onClick={() => show(x.id)}>
                      {titleOf(x, sectorName(x.sector))}
                    </button>
                    <small>
                      {boss ? `${x.name}، ` : ''}
                      {x.area}، {ago(x.t)}
                    </small>
                    <p>
                      {x.lines
                        .slice(0, 3)
                        .map((i) => i.n)
                        .join('، ')}
                      {x.lines.length > 3 ? ` و${nItems(x.lines.length - 3)} بعد` : ''}
                    </p>
                    <span className="end">{boss ? x.offers?.length ? nOff(x.offers.length) : x.to ? 'ينتظر المحلات' : <b className="tag" data-s="late">ما وصلت لمحل</b> : x.mine && x.mine.status !== 'back' ? <Money v={x.mine.total} small /> : x.pass ? 'اعتذرت' : <b className="tag" data-s="new">سعّرها</b>}</span>
                  </li>
                ))}
              </ul>
              <Pager n={d.n} at={at} size={SIZE} set={setAt} />
            </>
          ) : (
            <Empty t={s ? 'ماكو تسعيرة بهذا البحث' : tab === 'new' ? 'ماكو تسعيرة تنتظر' : 'ماكو شي هنا بعد'} say={!s && tab === 'new' ? 'أول ما يطلب زبون تسعيرة تطلع هنا ويوصلك إشعار.' : undefined} />
          )
        }
      </Wait>
      {id ? <One key={id} id={id} boss={boss} onClose={() => show(null)} /> : null}
    </>
  );
}
/** التوزيع: وحده للمحلات المناسبة، أو الإدارة تختار كل مرة */
function Hand() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, run] = useAct();
  useEffect(() => void siteGet('settings').then((s) => setOn(s.hand !== true), () => undefined), []);
  if (on === null) return null;
  return (
    <div className="fld hand" data-row="">
      <span>
        ترسل وحدها للمحلات
        <small>{on ? 'كل تسعيرة توصل هسه للمحلات اللي عندها بضاعتها، لحد 8 محلات.' : 'توصلك إنت بس، وإنت تختار لأي محل ترسلها.'}</small>
      </span>
      <Switch
        on={on}
        busy={busy}
        label="ترسل وحدها للمحلات"
        set={(x) =>
          void run(async () => {
            const { hand: _, ...old } = await siteGet('settings');
            await siteSet('settings', x ? old : { ...old, hand: true });
            setOn(x);
          }, x ? 'ترسل وحدها' : 'إنت توزعها')
        }
      />
    </div>
  );
}

function One({ id, boss, onClose }: { id: string; boss: boolean; onClose: () => void }) {
  const { v } = useApp();
  const q = useLoad(async () => row(await rpc('quote_one', { qid: id })), [id, v.quotes]);
  const [form, setForm] = useState<{ id: string; name: string } | null>(null);
  const [busy, run] = useAct();
  const x = q.d;
  const open = x?.status === 'open';
  const go = (f: () => Promise<unknown>, done: string): void =>
    void run(async () => {
      await f();
      q.again();
    }, done);
  if (x && form)
    return (
      <Offer
        q={x}
        shop={form}
        boss={boss}
        old={boss ? (x.offers?.find((o) => o.shop === form.id) ?? null) : x.mine}
        onClose={() => setForm(null)}
        done={() => {
          setForm(null);
          q.again();
        }}
      />
    );
  const mine = x?.mine && x.mine.status !== 'back' ? x.mine : null;
  return (
    <Sheet
      title={x ? titleOf(x, sectorName(x.sector)) : 'التسعيرة'}
      say={
        x ? (
          <>
            <bdi dir="ltr">{x.id}</bdi>، {ago(x.t)}
          </>
        ) : undefined
      }
      onClose={onClose}
      foot={
        !x || !open ? (
          x?.order ? (
            <Link className="btn y" href={`/orders/?id=${x.order}`}>
              افتح الطلب
            </Link>
          ) : null
        ) : boss ? (
          <Btn
            className="ghost"
            busy={busy}
            onClick={async () => {
              if (await ask({ t: 'تسد هاي التسعيرة؟', say: 'الزبون ما يگدر يختار منها بعد. إذا ما اتفقت وياه، خابره أول.', yes: 'سدّها', bad: true })) go(() => call('close_quote', { qid: id }), 'انسدت');
            }}
          >
            سدّها
          </Btn>
        ) : (
          <>
            <Btn y busy={busy} onClick={() => setForm({ id: '', name: '' })}>
              {mine ? 'عدّل سعرك' : 'سعّرها'}
            </Btn>
            {mine ? (
              <Btn
                className="ghost"
                busy={busy}
                onClick={async () => {
                  if (await ask({ t: 'تسحب عرضك؟', say: 'الزبون ما يشوفه بعد. تگدر ترسل غيره طول ما هي مفتوحة.', yes: 'اسحبه', bad: true })) go(() => call('back_offer', { qid: id }), 'انسحب عرضك');
                }}
              >
                اسحبه
              </Btn>
            ) : (
              <Btn className="ghost" busy={busy} onClick={() => go(() => call('pass_quote', { qid: id, v: !x.pass }), x.pass ? 'رجعت لقائمتك' : 'راحت من قائمتك')}>
                {x.pass ? 'رجّعها' : 'ما عندي'}
              </Btn>
            )}
          </>
        )
      }
    >
      <Wait q={q}>
        {(d) =>
          d === null ? (
            <Empty t="هاي التسعيرة ما موجودة" say="يمكن الرقم غلط، أو ما انرسلت لمحلك." />
          ) : (
            <>
              <section className="osum">
                <div>
                  <span className="tag" data-s={d.status === 'open' ? 'new' : d.status === 'done' ? 'done' : 'cancel'}>
                    {d.status === 'open' ? 'مفتوحة' : d.status === 'done' ? 'انحسمت' : 'مسدودة'}
                  </span>
                  <span className="tag">{sectorName(d.sector)}</span>
                  {d.due ? <span className="tag">{due(d)}</span> : null}
                </div>
                <p>
                  {d.area}
                  {d.budget ? `، ميزانيته ${fmt(d.budget)} د.ع` : ''}
                  {d.status === 'open' ? `، مفتوحة لحد ${day(d.until)}` : ''}
                </p>
                {d.note ? <blockquote>{d.note}</blockquote> : null}
              </section>
              {boss ? (
                <section className="sec">
                  <h3>الزبون</h3>
                  <p className="who">
                    <b>{d.name}</b>
                    <span dir="ltr">{showPhone(d.phone!)}</span>
                  </p>
                  <div className="row">
                    <a className="btn ghost sm" href={`tel:${d.phone}`}>
                      <Icon n="tel" />
                      اتصل
                    </a>
                    <a className="btn ghost sm" href={wa(d.phone!)} target="_blank" rel="noopener noreferrer">
                      <Icon n="chat" />
                      واتساب
                    </a>
                  </div>
                </section>
              ) : null}
              <section className="sec">
                <header>
                  <h3>المواد</h3>
                  {boss ? (
                    <button type="button" className="tx" onClick={() => void run(() => copy(plain(d)), 'انّسخت القائمة، بلا اسم الزبون ورقمه')}>
                      انسخ القائمة
                    </button>
                  ) : null}
                </header>
                <ul className="its">
                  {d.lines.map((i, n) => (
                    <li key={n}>
                      <div>
                        <b>{i.n}</b>
                        {mine?.prices[n] ? (
                          <small>
                            {fmt(mine.prices[n].p)} لكل {i.u}
                            {mine.prices[n].n ? `، ${mine.prices[n].n}` : ''}
                          </small>
                        ) : mine ? (
                          <small>ما عندك</small>
                        ) : null}
                      </div>
                      <span>{qty(i.q, i.u)}</span>
                      {mine ? <span className="amt">{mine.prices[n] ? fmt(sumOf(i, mine.prices[n])) : ''}</span> : null}
                    </li>
                  ))}
                  {mine ? (
                    <li className="fee">
                      <div>التوصيل</div>
                      <span className="amt">{mine.fee ? fmt(mine.fee) : 'مجاني'}</span>
                    </li>
                  ) : null}
                </ul>
                {mine ? (
                  <p className="who tot">
                    <b>عرضك{mine.status === 'old' ? '، خلصت مدته' : mine.status === 'lost' ? '، الزبون ما اختاره' : mine.status === 'won' ? '، اختاره الزبون' : ''}</b>
                    <Money v={mine.total} />
                  </p>
                ) : null}
              </section>
              {d.pics ? <Photos id={d.id} n={d.pics} /> : null}
              {boss ? <Sent d={d} open={!!open} busy={busy} go={go} write={setForm} /> : null}
            </>
          )
        }
      </Wait>
    </Sheet>
  );
}
/** نص للواتساب: المواد والمنطقة، وبلا أي شي يعرّف الزبون */
const plain = (d: Row): string =>
  [`تسعيرة ${titleOf(d, sectorName(d.sector))}، ${d.area}`, ...d.lines.map((l, i) => `${i + 1}. ${l.n}: ${qty(l.q, l.u)}`), d.note, 'شكد تطلع عندك ويا التوصيل؟'].filter(Boolean).join('\n');

function Photos({ id, n }: { id: string; n: number }) {
  const q = useLoad(async () => (await rpc<string[]>('quote_photos', { qid: id })).map((b) => `data:image/${b.startsWith('UklG') ? 'webp' : 'jpeg'};base64,${b}`), [id]);
  return (
    <section className="sec">
      <h3>صور المكان</h3>
      <div className="qpic">{q.d ? q.d.map((s, i) => <img key={i} src={s} alt={`صورة المكان ${i + 1}`} />) : Array.from({ length: n }, (_, i) => <i key={i} />)}</div>
    </section>
  );
}
/** الإدارة: منو وصلته، منو شافها، وشنو رد. وتضيف محل، أو تكتب سعر محل ما عنده لوحة */
function Sent({ d, open, busy, go, write }: { d: Row; open: boolean; busy: boolean; go: (f: () => Promise<unknown>, done: string) => void; write: (s: { id: string; name: string }) => void }) {
  const me = useMe();
  const sl = useLoad(async () => (open ? (can(me, 'catalog') ? await shops() : (must(await db().from('shops').select('id,name,area,demo,live').order('pos')) as { id: string; name: string; area: string; demo: boolean; live: boolean }[])) : []), [open]);
  const off = new Map(d.offers?.map((o) => [o.shop, o]));
  const all = [...d.shops, ...(d.offers ?? []).filter((o) => !d.shops.some((s) => s.id === o.shop)).map((o) => ({ id: o.shop, name: o.name, phone: '', seen: null, pass: false, acct: false }))];
  const rest = sl.d?.filter((s) => !all.some((x) => x.id === s.id)) ?? [];
  const say = (s: ToShop): string => {
    const o = off.get(s.id);
    if (o) return o.status === 'won' ? 'اختاره الزبون' : o.status === 'lost' ? 'ما اختاره الزبون' : o.status === 'old' ? 'خلصت مدة عرضه' : `${nItems(o.prices.filter(Boolean).length)} من ${fmt(d.lines.length)}`;
    return s.pass ? 'ما عنده' : !s.acct ? 'ما عنده لوحة. خابره واكتب سعره' : s.seen ? `شافها ${ago(s.seen)}` : 'بعد ما شافها';
  };
  return (
    <section className="sec">
      <h3>{all.length ? 'المحلات' : 'بعد ما وصلت لأي محل'}</h3>
      <ul className="its">
        {all.map((s) => (
          <li key={s.id}>
            <div>
              <b>{s.name}</b>
              <small>{say(s)}</small>
            </div>
            {open ? (
              <button type="button" className="tx" onClick={() => write({ id: s.id, name: s.name })}>
                {off.has(s.id) ? 'عدّل' : 'اكتب سعره'}
              </button>
            ) : (
              <span />
            )}
            <span className="amt">{off.has(s.id) ? fmt(off.get(s.id)!.total) : ''}</span>
          </li>
        ))}
      </ul>
      {open && rest.length ? (
        <Field t="ارسلها لمحل" say="المحل يشوف المواد والمنطقة بس. اسم الزبون ورقمه يوصلونه إذا الزبون اختاره.">
          <select
            value=""
            disabled={busy}
            onChange={(e) => {
              const s = rest.find((x) => x.id === e.target.value);
              if (s) go(() => call('send_quote', { qid: d.id, ids: [s.id] }), `وصلت إلى ${s.name}`);
            }}
          >
            <option value="">اختار المحل</option>
            {rest.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}، {s.area}
                {s.demo ? ' (محل عرض)' : ''}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
    </section>
  );
}

interface Own {
  id: string;
  name: string;
  price: number;
  unit: string;
  dept: string;
  stock: number | null;
}
/** ورقة السعر: سعر الوحدة، والمجموع يطلع وحده. الفارغ يعني ما عنده */
function Offer({ q, shop, boss, old, onClose, done }: { q: Row; shop: { id: string; name: string }; boss: boolean; old: QOffer | null; onClose: () => void; done: () => void }) {
  const me = useMe();
  const sid = boss ? shop.id : (me.shop?.id ?? '');
  const [p, setP] = useState<(Partial<QPrice> | null)[]>(() => q.lines.map((_, i) => old?.prices[i] ?? {}));
  const [fee, setFee] = useState<number | null>(old?.fee ?? null);
  const [days, setDays] = useState(old?.days ?? 2);
  const [keep, setKeep] = useState('7');
  const [whole, setWhole] = useState(old?.whole ?? false);
  const [note, setNote] = useState(old?.note ?? '');
  const [dirty, setDirty] = useState(false);
  const [busy, run] = useAct();
  /* بضاعة المحل من نفس الأقسام: المادة اللي عنده بالضبط ينكتب سعرها وحده */
  const own = useLoad(async () => {
    const depts = [...new Set(q.lines.flatMap((l) => (l.d ? [l.d] : [])))];
    const l = depts.length ? (must(await db().from('products').select('id,name,price,unit,dept,stock').eq('shop_id', sid).eq('kids', 0).in('dept', depts).order('name').limit(400)) as Own[]) : [];
    if (!old)
      setP((v) =>
        v.map((x, i) => {
          const m = l.find((o) => o.id === q.lines[i]!.i) ?? l.find((o) => o.name.trim() === q.lines[i]!.n);
          return m && x && !x.p ? { ...x, p: m.price, i: m.id } : x;
        }),
      );
    if (!old) {
      const s = must(await db().from('shops').select('fee').eq('id', sid).maybeSingle()) as { fee: number } | null;
      setFee((f) => f ?? s?.fee ?? 0);
    }
    return l;
  }, [sid]);
  const set = (i: number, x: Partial<QPrice>): void => {
    setDirty(true);
    setP(p.map((y, j) => (j === i ? { ...y, ...x } : y)));
  };
  const n = p.filter((x) => x?.p).length;
  const sum = q.lines.reduce((a, l, i) => a + (p[i]?.p ? sumOf(l, { p: p[i].p }) : 0), 0) + (fee ?? 0);
  return (
    <Sheet
      title={boss ? `سعر ${shop.name}` : 'سعرك'}
      say={`${titleOf(q, sectorName(q.sector))}، ${q.area}`}
      onClose={onClose}
      dirty={dirty}
      foot={
        <>
          <p className="ftot">
            <small>{n < q.lines.length ? `${nItems(n)} من ${fmt(q.lines.length)}، ويا التوصيل` : 'كل المواد ويا التوصيل'}</small>
            <Money v={sum} />
          </p>
          <Btn
            y
            i="send"
            busy={busy}
            disabled={!n}
            onClick={async () => {
              const ok = await run(
                () =>
                  call('send_offer', {
                    qid: q.id,
                    sid: boss ? sid : null,
                    o: { prices: p.map((x) => (x?.p ? { p: x.p, ...(x.n?.trim() ? { n: x.n.trim() } : {}), ...(x.i ? { i: x.i } : {}) } : null)), fee: fee ?? 0, days, keep: Number(keep), whole, note },
                  }),
                'وصل السعر للزبون',
              );
              if (ok) done();
            }}
          >
            {old && old.status !== 'back' ? 'رسل السعر الجديد' : 'رسل السعر'}
          </Btn>
        </>
      }
    >
      <section className="sec">
        <p className="mut">سعر الوحدة بالدينار. المادة اللي ما عندك خليها فارغة.</p>
        <ul className="ofl">
          {q.lines.map((l, i) => {
            const x = p[i];
            const same = own.d?.filter((o) => o.dept === l.d) ?? [];
            const pick = same.find((o) => o.id === x?.i);
            return (
              <li key={i}>
                <div>
                  <b>{l.n}</b>
                  <small>{qty(l.q, l.u)}</small>
                </div>
                <Num v={x?.p ?? null} set={(v) => set(i, { p: v ?? undefined })} label={`سعر ${l.n} لكل ${l.u}`} max={1e9} unit="د.ع" />
                <span className="amt">{x?.p ? fmt(sumOf(l, { p: x.p })) : ''}</span>
                <div className="ofx">
                  {same.length ? (
                    <select aria-label={`المنتج من ${boss ? 'المحل' : 'محلك'}: ${l.n}`} value={x?.i ?? ''} onChange={(e) => { const o = same.find((y) => y.id === e.target.value); set(i, { i: o?.id, ...(o ? { p: o.price } : {}) }); }}>
                      <option value="">بلا ربط بالمخزون</option>
                      {same.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}، {fmt(o.price)} لكل {o.unit}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <input value={x?.n ?? ''} maxLength={70} aria-label={`ملاحظة على ${l.n}`} placeholder="الصنف أو القياس، اختياري" onChange={(e) => set(i, { n: e.target.value })} />
                </div>
                {pick && pick.stock !== null && pick.stock < l.q ? <small className="bad">بالمخزون {fmt(pick.stock)} بس</small> : null}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="sec form">
        <div className="two">
          <Field t="التوصيل">
            <Num v={fee} set={(v) => { setDirty(true); setFee(v); }} unit="د.ع" ph="0" label="أجرة التوصيل" max={1e8} />
          </Field>
          <Field t="يوصل خلال">
            <select value={days} onChange={(e) => { setDirty(true); setDays(Number(e.target.value)); }}>
              {[0, 1, 2, 3, 4, 5, 7, 10, 14, 21, 30].concat([0, 1, 2, 3, 4, 5, 7, 10, 14, 21, 30].includes(days) ? [] : [days]).map((d) => (
                <option key={d} value={d}>
                  {d ? cnt(d, 'يوم واحد', 'يومين', 'أيام', 'يوم') : 'نفس اليوم'}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field t="السعر يبقى">
          <Seg
            l={[
              ['3', '3 أيام'],
              ['7', 'أسبوع'],
              ['14', 'أسبوعين'],
              ['30', 'شهر'],
            ]}
            v={keep}
            set={setKeep}
            label="مدة العرض"
          />
        </Field>
        <div className="fld" data-row="">
          <span>
            السعر للكل سوا
            <small>الزبون ياخذ كل موادك أو ما ياخذ. بلاها يگدر ينقّي.</small>
          </span>
          <Switch on={whole} set={(x) => { setDirty(true); setWhole(x); }} label="السعر للكل سوا" />
        </div>
        <Field t="ملاحظة للزبون">
          <textarea rows={2} maxLength={400} value={note} placeholder="التركيب، الضمان، أو شنو يشمل السعر" onChange={(e) => { setDirty(true); setNote(e.target.value); }} />
        </Field>
      </section>
    </Sheet>
  );
}
