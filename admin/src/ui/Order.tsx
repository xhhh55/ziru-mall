'use client';
// الطلب كامل بورقة وحدة: الزبون، المواد، السائق، والملاحظات. نفسها للإدارة وللمحل
import { useEffect, useState } from 'react';
import { fmt, qty, showPhone, when } from '@/lib/base';
import { DEPTS } from '@/lib/catalog';
import { SECTORS } from '@/lib/config';
import type { Status } from '@/lib/types';
import { way } from '@/lib/geo';
import { fullAddr } from '@/lib/zone';
import { beat, can, useAct, useLoad, useMe } from '~/lib/app';
import { ago, DRILL, drill, NEXT, OCOLS, SLOT, STATUS, wa, type OrderRow } from '~/lib/data';
import { db, must, rpc } from '~/lib/db';
import { askText, Btn, copy, Empty, Field, Money, Num, Sheet, Wait } from './kit';
import { OrderReturns } from './Returns';
import { Icon } from './Icon';

export const Tag = ({ s, late }: { s: Status; late?: boolean }) => (
  <span className="tag" data-s={late ? 'late' : s}>
    {late ? 'متأخر' : STATUS[s]}
  </span>
);
export const sectorName = (k: string | null): string => SECTORS.find((s) => s.k === k)?.n ?? '';
const WHY = ['خلصت البضاعة', 'الزبون غيّر رأيه', 'العنوان بعيد', 'الزبون ما يرد'];

export async function step(o: OrderRow, st: Status, why = ''): Promise<void> {
  if (o.drill) {
    await rpc('drill_step', { st });
    beat('orders');
  } else await rpc('set_status', { oid: o.id, st, why });
}
/** شنو يصير بكل خطوة. تطلع بطلب التجربة بس */
const GUIDE: Record<Status, [string, string]> = {
  new: ['هيچ يوصلك الطلب', 'شوف المواد والعنوان. إذا البضاعة موجودة اضغط «اقبل الطلب»، والزبون يوصله خبر بلحظتها.'],
  ok: ['قبلته', 'اضغط «ابدأ التجهيز» من تبدي تلم المواد. بالطلب الحقيقي، إذا مادة خلصت تنقّصها من هالورقة والمجموع يتعدل وحده.'],
  prep: ['يتجهّز', 'اطبع الوصل من آخر الورقة وخليه ويا البضاعة. من تطلع السيارة اضغط «طلع بالطريق».'],
  ship: ['بالطريق', 'من يستلم الزبون ويدفع اضغط «وصل للزبون». هنا يخلص الطلب، والحقيقي ينحسب بمبيعاتك.'],
  done: ['خلصت التجربة', 'هيچ يمشي كل طلب من يوصلك لحد ما يستلمه الزبون. هذا ما انحسب بمبيعاتك ولا نقص من مخزونك.'],
  cancel: ['لغيت التجربة', 'بالطلب الحقيقي السبب يوصل للزبون والبضاعة ترجع لمخزونك. تكدر تعيد التجربة بأي وقت.'],
};
export async function cancelIt(o: OrderRow): Promise<string | null> {
  if (o.drill) return askText({ t: 'تلغي طلب التجربة؟', say: 'بالطلب الحقيقي السبب يوصل للزبون، والبضاعة ترجع للمخزون.', yes: 'ألغي التجربة', no: 'خليه', bad: true, field: 'السبب', quick: WHY, need: true });
  return askText({ t: `تلغي الطلب ${o.id}؟`, say: 'السبب يوصل للزبون، والبضاعة ترجع للمخزون. الطلب الملغي ما يرجع.', yes: 'ألغي الطلب', no: 'خليه', bad: true, field: 'السبب', quick: WHY, need: true });
}
export interface Driver {
  id: string;
  name: string;
  phone: string;
  active: boolean;
  todo: number;
  out: number;
  done: number;
  held: number;
}
export function DriverPick({ o, l, set, busy }: { o: { driver: string | null; id: string }; l: Driver[]; set: (id: string | null) => void; busy?: boolean }) {
  return (
    <select aria-label={`سائق الطلب ${o.id}`} value={o.driver ?? ''} disabled={busy} onChange={(e) => set(e.target.value || null)}>
      <option value="">بلا سائق</option>
      {l
        .filter((d) => d.active || d.id === o.driver)
        .map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
            {d.todo + d.out ? ` (${d.todo + d.out} عنده)` : ''}
          </option>
        ))}
    </select>
  );
}

export function OrderSheet({ id, onClose, changed }: { id: string; onClose: () => void; changed: () => void }) {
  const me = useMe();
  const boss = can(me, 'orders');
  const test = id === DRILL;
  const q = useLoad(async () => (test ? (me.shop ? drill(me.shop.id) : null) : (must(await db().from('orders').select(OCOLS).eq('id', id).maybeSingle()) as unknown as OrderRow | null)), [id]);
  const dr = useLoad(async () => (boss ? rpc<Driver[]>('drivers') : []), [boss]);
  const [busy, run] = useAct();
  const [edit, setEdit] = useState<Record<number, number> | null>(null);
  const [memo, setMemo] = useState('');
  const o = q.d;
  useEffect(() => setMemo(o?.memo ?? ''), [o?.memo]);
  const go = (f: () => Promise<void>, done?: string): void =>
    void run(async () => {
      await f();
      q.again();
      changed();
    }, done);
  const open = o && !['done', 'cancel'].includes(o.status);
  const next = o && NEXT[o.status];
  const isLate = !!o && !test && o.status === 'new' && Date.now() - +new Date(o.created_at) > 36e5;
  return (
    <Sheet
      title={
        test ? (
          'طلب تجربة'
        ) : (
          <>
            طلب <bdi dir="ltr">{id}</bdi>
          </>
        )
      }
      say={o ? `${o.data.shopName}، ${ago(o.created_at)}` : undefined}
      onClose={onClose}
      dirty={!!edit}
      foot={
        o && open ? (
          edit ? (
            <>
              <Btn y busy={busy} onClick={() => go(async () => { await rpc('edit_order', { oid: o.id, q: Object.fromEntries(Object.entries(edit).map(([k, v]) => [String(+k + 1), v])) }); setEdit(null); }, 'انحفظت الكميات ووصل خبر للزبون')}>
                احفظ الكميات
              </Btn>
              <Btn className="ghost" onClick={() => setEdit(null)}>
                خليها مثل ما هي
              </Btn>
            </>
          ) : (
            <>
              {next ? (
                <Btn y busy={busy} onClick={() => go(() => step(o, next[0]), test ? undefined : `${o.id}: ${STATUS[next[0]]}`)}>
                  {next[1]}
                </Btn>
              ) : null}
              <Btn
                className="ghost"
                busy={busy}
                onClick={async () => {
                  const w = await cancelIt(o);
                  if (w) go(() => step(o, 'cancel', w), test ? undefined : `انلغى ${o.id}`);
                }}
              >
                ألغي الطلب
              </Btn>
            </>
          )
        ) : o && test ? (
          <Btn busy={busy} onClick={() => go(async () => { await rpc('drill_start'); beat('orders'); })}>
            عيد التجربة
          </Btn>
        ) : null
      }
    >
      <Wait q={q}>
        {(x) =>
          x === null ? (
            test ? <Empty t="بعد ماكو طلب تجربة" say="تطلبه من صفحة «اليوم»." /> : <Empty t="الطلب ما موجود" say="يمكن الرقم غلط، أو الطلب مال محل ثاني." />
          ) : (
            <>
              {test ? (
                <section className="guide" aria-live="polite">
                  <h3>{GUIDE[x.status][0]}</h3>
                  <p>{GUIDE[x.status][1]}</p>
                </section>
              ) : null}
              <section className="osum">
                <div>
                  <Tag s={x.status} late={isLate} />
                  {x.sector ? <span className="tag">{sectorName(x.sector)}</span> : null}
                  {x.data.edited ? <span className="tag">معدّل</span> : null}
                </div>
                <strong>
                  <Money v={x.data.total} />
                </strong>
                {x.data.why ? <p className="bar bad">سبب الإلغاء: {x.data.why}</p> : null}
                {x.issue ? <p className="bar bad">{x.status === 'done' ? `ملاحظة السائق: ${x.issue}` : `السائق ما گدر يوصّل: ${x.issue}`}</p> : null}
              </section>

              <section className="sec">
                <h3>الزبون</h3>
                <p className="who">
                  <b>{x.data.cust.name}</b>
                  {x.data.cust.phone ? <span dir="ltr">{showPhone(x.data.cust.phone)}</span> : null}
                </p>
                {test && x.data.cust.phone ? <p className="mut">هذا رقم محلك. الاتصال يجيك إلك، مو لزبون.</p> : null}
                <p>
                  {x.data.cust.addr}
                  {x.data.cust.floor ? `، الطابق ${x.data.cust.floor}` : ''}
                </p>
                <p className="mut">
                  {x.data.cust.day ? when(x.data.cust.day).split('،')[0] : 'أي يوم'}، {SLOT[x.data.cust.slot] ?? 'أي وقت'}
                </p>
                {x.data.cust.note ? <blockquote>{x.data.cust.note}</blockquote> : null}
                <div className="row">
                  {x.data.cust.phone ? (
                    <>
                      <a className="btn ghost sm" href={`tel:${x.data.cust.phone}`}>
                        <Icon n="tel" />
                        اتصل
                      </a>
                      <a className="btn ghost sm" href={wa(x.data.cust.phone)} target="_blank" rel="noopener noreferrer">
                        <Icon n="chat" />
                        واتساب
                      </a>
                    </>
                  ) : null}
                  {x.data.cust.geo ? (
                    <a className="btn ghost sm" href={way(x.data.cust.geo)} target="_blank" rel="noopener noreferrer">
                      <Icon n="pin" />
                      مكانه بالخريطة
                    </a>
                  ) : null}
                  <Btn className="ghost sm" i="dup" onClick={() => void run(() => copy([x.data.cust.name, x.data.cust.phone, `${fullAddr(x.data.cust)}${x.data.cust.floor ? `، الطابق ${x.data.cust.floor}` : ''}`, x.data.cust.geo ? way(x.data.cust.geo) : ''].filter(Boolean).join('\n')), 'انّسخ العنوان')}>
                    انسخ
                  </Btn>
                </div>
              </section>

              <section className="sec">
                <header>
                  <h3>المواد</h3>
                  {!test && ['new', 'ok', 'prep'].includes(x.status) && !edit ? (
                    <button type="button" className="tx" onClick={() => setEdit(Object.fromEntries(x.data.items.map((i, n) => [n, i.q])))}>
                      مادة خلصت؟ نقّصها
                    </button>
                  ) : null}
                </header>
                <ul className="its">
                  {x.data.items.map((i, n) => (
                    <li key={n} data-gone={edit?.[n] === 0 || undefined}>
                      <div>
                        <b>{i.n}</b>
                        <small>
                          {DEPTS[i.d] ?? ''}
                          {i.r ? `، ${i.r}` : ''}، {fmt(i.p)} لكل {i.u}
                        </small>
                      </div>
                      {edit ? <Num v={edit[n] ?? 0} set={(v) => setEdit({ ...edit, [n]: Math.min(i.q, v ?? 0) })} dec max={i.q} label={`كمية ${i.n}`} unit={i.u} /> : <span>{qty(i.q, i.u)}</span>}
                      <span className="amt">{fmt(i.p * (edit ? (edit[n] ?? 0) : i.q))}</span>
                    </li>
                  ))}
                  <li className="fee">
                    <div>أجرة التوصيل</div>
                    <span className="amt">{x.data.fee ? fmt(x.data.fee) : 'مجاني'}</span>
                  </li>
                  {x.data.cp ? (
                    <li className="fee">
                      <div>
                        خصم الكوبون <bdi dir="ltr">{x.data.cp.code}</bdi>، على {x.data.cp.by === 'mall' ? 'المول' : 'المحل'}
                      </div>
                      <span className="amt">
                        <bdi dir="ltr">-{fmt(x.data.cp.off)}</bdi>
                      </span>
                    </li>
                  ) : null}
                  {x.refund ? (
                    <li className="fee">
                      <div>رجع للزبون</div>
                      <span className="amt">{fmt(x.refund)}</span>
                    </li>
                  ) : null}
                </ul>
              </section>

              {!test && x.status === 'done' ? <OrderReturns o={x} changed={() => { q.again(); changed(); }} /> : null}

              {boss && open ? (
                <section className="sec">
                  <Field t="السائق" say={x.driver ? 'اسمه ورقمه يطلعون للزبون من يصير الطلب بالطريق' : (dr.d?.length ?? 1) ? undefined : 'ماكو سواق بعد. أضفهم من صفحة الفريق والسواق'}>
                    <DriverPick o={x} l={dr.d ?? []} busy={busy} set={(uid) => go(() => rpc('give_order', { oid: x.id, uid }), uid ? 'انطى للسائق، ووصله إشعار' : 'انسحب من السائق')} />
                  </Field>
                </section>
              ) : x.drv ? (
                <section className="sec">
                  <h3>السائق</h3>
                  <p className="who">
                    <b>{x.drv.name}</b>
                    <span dir="ltr">{showPhone(x.drv.phone)}</span>
                  </p>
                  {x.cash != null ? (
                    <p className="mut">
                      استلم {fmt(x.cash)} د.ع{x.settled_at ? '، وتسلمت للإدارة' : '، وبعدها بعهدته'}
                    </p>
                  ) : null}
                </section>
              ) : null}

              {test ? null : (
              <section className="sec">
                <Field t="ملاحظة داخلية" say="تشوفها الإدارة والمحل بس. الزبون ما تطلعله.">
                  <textarea rows={2} maxLength={400} value={memo} onChange={(e) => setMemo(e.target.value)} />
                </Field>
                {memo.trim() !== x.memo ? (
                  <Btn className="sm" busy={busy} onClick={() => go(() => rpc('memo_order', { oid: x.id, t: memo }), 'انحفظت الملاحظة')}>
                    احفظ الملاحظة
                  </Btn>
                ) : null}
              </section>
              )}

              <section className="sec">
                <header>
                  <h3>مشى الطلب</h3>
                  <span className="row">
                    {x.status === 'cancel' ? null : (
                      <button type="button" className="tx" disabled={busy} onClick={() => void run(async () => (await import('~/lib/papers')).billOf(x))}>
                        فاتورة PDF
                      </button>
                    )}
                    <button type="button" className="tx" onClick={() => window.print()}>
                      اطبع الوصل
                    </button>
                  </span>
                </header>
                <ol className="hist">
                  {x.hist.map((h, i) => (
                    <li key={i}>
                      <b>{STATUS[h.s]}</b>
                      <time>{when(h.t)}</time>
                    </li>
                  ))}
                </ol>
              </section>
              <Receipt o={x} />
            </>
          )
        }
      </Wait>
    </Sheet>
  );
}
/** الوصل: يطلع بالطباعة بس، بعرض 80 ملم أو A4 حسب الطابعة */
const Receipt = ({ o }: { o: OrderRow }) => (
  <article className="rcpt" aria-hidden="true">
    <h1>ZIRU MALL</h1>
    <p>
      {o.data.shopName}
      <br />
      {o.drill ? 'طلب تجربة، مو للبيع' : <>طلب <bdi dir="ltr">{o.id}</bdi></>}
      <br />
      {when(o.created_at)}
    </p>
    <table>
      <tbody>
        {o.data.items.map((i, n) => (
          <tr key={n}>
            <td>
              {i.n}
              <br />
              {qty(i.q, i.u)} × {fmt(i.p)}
            </td>
            <td>{fmt(i.q * i.p)}</td>
          </tr>
        ))}
        <tr>
          <td>التوصيل</td>
          <td>{fmt(o.data.fee)}</td>
        </tr>
        {o.data.cp ? (
          <tr>
            <td>خصم الكوبون {o.data.cp.code}</td>
            <td>
              <bdi dir="ltr">-{fmt(o.data.cp.off)}</bdi>
            </td>
          </tr>
        ) : null}
        <tr className="tot">
          <td>المجموع</td>
          <td>{fmt(o.data.total)} د.ع</td>
        </tr>
      </tbody>
    </table>
    <p>
      {o.data.cust.name}
      <br />
      <bdi dir="ltr">{o.data.cust.phone}</bdi>
      <br />
      {o.data.cust.addr}
      {o.data.cust.floor ? `، الطابق ${o.data.cust.floor}` : ''}
    </p>
    <p>الدفع نقداً عند الاستلام</p>
  </article>
);
