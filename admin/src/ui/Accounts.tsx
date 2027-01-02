'use client';
// حساب المول ويا كل محل: كل طلب وصل سطر، وكل مرتجع ودفعة سطر. الرقم واحد عند الطرفين
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { fmt, when } from '@/lib/base';
import { beat, useAct, useApp, useLoad, useMe, type Load } from '~/lib/app';
import { bday, excel, wa } from '~/lib/data';
import { rpc } from '~/lib/db';
import { ask, askText, Btn, Empty, Field, Head, Money, Num, Seg, Sheet, Wait } from './kit';
import { OrderSheet } from './Order';
import { back } from './Reports';
import { Icon } from './Icon';

interface Row {
  id: string;
  name: string;
  phone?: string;
  /** نسبته الخاصة. null = على العامة */
  own?: number | null;
  pct?: number;
  bal: number;
  sales?: number;
  cut?: number;
  n?: number;
  last?: number | null;
}
interface Book {
  def: number | null;
  shops: Row[];
  gone: Row[];
}
type Kind = 'sale' | 'back' | 'pay' | 'fix';
export interface Line {
  id: number;
  kind: Kind;
  order: string | null;
  goods: number;
  off: number;
  fee: number;
  pct: number | null;
  cut: number;
  held: 'mall' | 'shop' | null;
  cash: number;
  amount: number;
  note: string;
  who: string;
  t: number;
}
export interface Statement {
  bal: number;
  pct: number;
  was: number;
  rows: Line[];
  sum: { n: number; goods: number; back: number; off: number; fee: number; cut: number; pay: number; fix: number };
}
export const KIND: Record<Kind, string> = { sale: 'طلب وصل', back: 'مرتجع', pay: 'دفعة', fix: 'تصحيح' };
/** موجب بالدفتر = المول مطلوب للمحل. الجملة تنگلب حسب منو يقرا */
export const side = (b: number, mine: boolean): string => (!b ? 'الحساب متصفي' : b > 0 ? (mine ? 'إلك عند المول' : 'المول مطلوب للمحل') : mine ? 'عليك للمول' : 'المحل مطلوب للمول');
const Sign = ({ v }: { v: number }) => (
  <bdi dir="ltr" className={v < 0 ? 'neg' : undefined}>
    {v > 0 ? '+' : ''}
    {fmt(v)}
  </bdi>
);

export function Accounts() {
  const me = useMe();
  return me.role === 'vendor' ? <Mine id={me.shop!.id} /> : <Boss />;
}
function Mine({ id }: { id: string }) {
  return (
    <>
      <Head t="حسابي ويا المول" say="كل طلب يوصل ينكتب هنا وحده، ويا عمولته ومنو استلم الفلوس." />
      <StatementView sid={id} mine />
    </>
  );
}

/* ---------- صاحب المول ---------- */
function Boss() {
  const { v } = useApp();
  const sp = useSearchParams();
  const router = useRouter();
  const q = useLoad(() => rpc<Book>('money'), [v.orders, v.shops, v.notes]);
  const show = (x: string | null): void => router.replace(x ? `/money/?id=${x}` : '/money/', { scroll: false });
  const all = [...(q.d?.shops ?? []), ...(q.d?.gone ?? [])];
  const at = all.find((s) => s.id === sp.get('id'));
  const pay = all.reduce((a, s) => a + Math.max(0, s.bal), 0);
  const get = all.reduce((a, s) => a + Math.max(0, -s.bal), 0);
  const cut = all.reduce((a, s) => a + (s.cut ?? 0), 0);
  return (
    <>
      <Head t="حسابات المحلات" say="الطلب يدخل الحساب من يوصل للزبون. محلات النموذج ما تنحسب.">
        <Btn
          className="ghost"
          i="save"
          disabled={!all.length}
          onClick={() =>
            void excel(`accounts-${bday()}`, 'الحسابات', [
              ['المحل', 'النسبة %', 'الطلبات', 'المبيعات', 'عمولة المول', 'المول مطلوب للمحل', 'المحل مطلوب للمول', 'آخر دفعة'],
              ...all.map((s) => [s.name, s.pct ?? null, s.n ?? null, s.sales ?? null, s.cut ?? null, Math.max(0, s.bal), Math.max(0, -s.bal), s.last ? bday(s.last) : '']),
            ])
          }
        >
          نزّلها إكسل
        </Btn>
      </Head>
      <Wait q={q}>
        {(d) => (
          <>
            <dl className="nums three">
              <div>
                <dt>تسلّمه للمحلات</dt>
                <dd>
                  <Money v={pay} />
                </dd>
              </div>
              <div>
                <dt>تستلمه منهم</dt>
                <dd>
                  <Money v={get} />
                </dd>
              </div>
              <div>
                <dt>عمولة المول كلها</dt>
                <dd>
                  <Money v={cut} />
                </dd>
              </div>
            </dl>
            <DefCut q={q} />
            {d.shops.length ? (
              <ul className="acc">
                {d.shops.map((s) => (
                  <li key={s.id}>
                    <div className="nm">
                      <button type="button" className="cover" onClick={() => show(s.id)}>
                        {s.name}
                      </button>
                      <small>
                        {s.n ? `${fmt(s.n)} طلب واصل` : 'بعد ما وصل إله طلب'}
                        {s.last ? `، آخر دفعة ${when(s.last).split('،')[0]}` : ''}
                      </small>
                    </div>
                    <span className="tag">
                      {fmt(s.pct ?? 0)}%{s.own != null ? ' خاصة' : ''}
                    </span>
                    <p className="hold">
                      <Money v={Math.abs(s.bal)} />
                      <small>{side(s.bal, false)}</small>
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty t="بعد ماكو محل حقيقي" say="أول ما تفتح محل يطلع حسابه هنا." />
            )}
            {d.gone.length ? (
              <section>
                <h2 className="h2">محلات انحذفت وحسابها مفتوح</h2>
                <ul className="acc">
                  {d.gone.map((s) => (
                    <li key={s.id}>
                      <div className="nm">
                        <button type="button" className="cover" onClick={() => show(s.id)}>
                          {s.name ?? s.id}
                        </button>
                      </div>
                      <span />
                      <p className="hold">
                        <Money v={Math.abs(s.bal)} />
                        <small>{side(s.bal, false)}</small>
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        )}
      </Wait>
      {at ? (
        <Sheet title={at.name ?? at.id} say="كشف الحساب" wide onClose={() => show(null)}>
          <StatementView key={at.id} sid={at.id} shop={at} def={q.d?.def ?? null} again={q.again} />
        </Sheet>
      ) : null}
    </>
  );
}
/** النسبة العامة: لكل محل ما إله نسبة خاصة */
function DefCut({ q }: { q: Load<Book> }) {
  const [v, setV] = useState<number | null>(q.d!.def);
  const [busy, run] = useAct();
  return (
    <section className="cutb">
      <Field t="عمولة المول العامة">
        <Num v={v} set={setV} dec max={50} unit="%" label="عمولة المول العامة" />
      </Field>
      <Btn
        busy={busy}
        disabled={v === q.d!.def || v === null}
        onClick={async () => {
          if (await ask({ t: `النسبة العامة ${fmt(v!)}%؟`, say: 'كل محل ما إله نسبة خاصة يوصله إشعار بالنسبة الجديدة.', yes: 'ثبّتها' })) void run(async () => { await rpc('set_cut', { sid: null, pct_: v }); q.again(); }, 'تثبتت النسبة');
        }}
      >
        ثبّتها
      </Btn>
      <p className="mut">{q.d!.def === null ? 'بعدها ما محددة، فكل طلب ينحسب بلا عمولة.' : 'على البضاعة بس، مو على التوصيل. تنحسب على الطلبات اللي توصل من بعد التغيير.'}</p>
    </section>
  );
}

/* ---------- الكشف ---------- */
type Span = 'm' | 'p' | '90' | 'x';
const first = (d: Date): string => `${bday(d).slice(0, 8)}01`;
const span = (s: Span, from: string, to: string): [string, string] => {
  if (s === 'x') return [from, to];
  if (s === '90') return [back(89), bday()];
  const m = first(new Date());
  if (s === 'm') return [m, bday()];
  const end = new Date(+new Date(`${m}T12:00:00+03:00`) - 864e5);
  return [first(end), bday(end)];
};
function StatementView({ sid, mine = false, shop, def, again }: { sid: string; mine?: boolean; shop?: Row; def?: number | null; again?: () => void }) {
  const { v } = useApp();
  const [s, setS] = useState<Span>('m');
  const [from, setFrom] = useState(back(29));
  const [to, setTo] = useState(bday());
  const [ord, setOrd] = useState<string | null>(null);
  const [a, b] = span(s, from, to);
  const me = useMe();
  const [busy, run] = useAct();
  const q = useLoad(() => rpc<Statement>('statement', { a, b, sid: mine ? null : sid }), [a, b, sid, v.orders, v.notes]);
  const re = (): void => {
    q.again();
    again?.();
  };
  const name = shop?.name ?? 'حسابي';
  /* موجب = للمحل، عند الطرفين: هذا كشف حساب المحل */
  const down = (d: Statement): void =>
    void excel(`statement-${a}-${b}`, 'كشف الحساب', [
      [name],
      ['من', a, 'إلى', b],
      ['الرصيد قبل الفترة', d.was],
      [],
      ['التاريخ', 'النوع', 'الطلب', 'البضاعة', 'خصم على المحل', 'توصيل للمحل', 'النسبة %', 'العمولة', 'الكاش', 'عند منو', 'إله أو عليه', 'ملاحظة'],
      ...d.rows.map((x) => [bday(x.t), KIND[x.kind], x.order ?? '', x.goods, x.off, x.fee, x.pct, x.cut, x.cash, x.held === 'mall' ? 'المول' : x.held === 'shop' ? 'المحل' : '', x.amount, x.note]),
      [],
      ['الرصيد هسه', d.bal, side(d.bal, mine)],
    ]);
  return (
    <>
      <Wait q={q}>
        {(d) => (
          <div className="st" aria-busy={q.busy || undefined}>
            <section className="balb" data-k={d.bal === 0 ? '0' : d.bal > 0 ? 'to' : 'from'}>
              <p>{side(d.bal, mine)}</p>
              <strong>
                <Money v={Math.abs(d.bal)} />
              </strong>
              {mine ? (
                <p className="mut">
                  {d.pct ? `عمولة المول ${fmt(d.pct)}% على البضاعة، والتوصيل بلا عمولة.` : 'محلك بلا عمولة هسه.'} {d.bal > 0 ? 'المول يسلّمك إياها، وتنكتب هنا دفعة.' : d.bal < 0 ? 'هاي عمولة طلبات إنت استلمت فلوسها من الزبون.' : ''}
                </p>
              ) : (
                <Settle sid={sid} bal={d.bal} name={name} phone={shop?.phone} re={re} />
              )}
            </section>
            {mine || !shop || shop.pct === undefined ? null : <OwnCut sid={sid} own={shop.own ?? null} def={def ?? null} re={re} />}
            <div className="tools">
              <Seg
                l={[
                  ['m', 'هذا الشهر'],
                  ['p', 'الشهر اللي فات'],
                  ['90', '3 أشهر'],
                  ['x', 'فترة'],
                ]}
                v={s}
                set={setS}
                label="الفترة"
              />
              {s === 'x' ? (
                <>
                  <label className="dt">
                    من
                    <input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
                  </label>
                  <label className="dt">
                    إلى
                    <input type="date" value={to} min={from} max={bday()} onChange={(e) => e.target.value && setTo(e.target.value)} />
                  </label>
                </>
              ) : null}
              <Btn className="ghost" i="save" disabled={!d.rows.length} onClick={() => down(d)}>
                إكسل
              </Btn>
              <Btn className="ghost" i="print" busy={busy} onClick={() => void run(async () => (await import('~/lib/papers')).statementPdf({ d, name: mine ? (me.shop?.name ?? '') : name, a, b }))}>
                كشف PDF
              </Btn>
            </div>
            <dl className="mini">
              <div>
                <dt>طلبات وصلت</dt>
                <dd>{fmt(d.sum.n)}</dd>
              </div>
              <div>
                <dt>بضاعة</dt>
                <dd>{fmt(d.sum.goods)}</dd>
              </div>
              {d.sum.back ? (
                <div>
                  <dt>رجعت</dt>
                  <dd>{fmt(d.sum.back)}</dd>
                </div>
              ) : null}
              {d.sum.off ? (
                <div>
                  <dt>كوبونات المحل</dt>
                  <dd>{fmt(d.sum.off)}</dd>
                </div>
              ) : null}
              <div>
                <dt>العمولة</dt>
                <dd>{fmt(d.sum.cut)}</dd>
              </div>
              {d.sum.fee ? (
                <div>
                  <dt>توصيل وصّله المحل</dt>
                  <dd>{fmt(d.sum.fee)}</dd>
                </div>
              ) : null}
            </dl>
            {d.rows.length ? (
              <ol className="led">
                {d.rows.map((x) => (
                  <li key={x.id}>
                    <div>
                      <b>
                        {KIND[x.kind]}{' '}
                        {x.order ? (
                          <button type="button" className="tx" onClick={() => setOrd(x.order)}>
                            <bdi dir="ltr">{x.order}</bdi>
                          </button>
                        ) : null}
                      </b>
                      <small>{told(x, mine)}</small>
                      {x.note ? <small>{x.note}</small> : null}
                    </div>
                    <time>{when(x.t)}</time>
                    <span className="amt">
                      <Sign v={x.amount} />
                    </span>
                  </li>
                ))}
                {d.was ? (
                  <li className="mut">
                    <div>قبل هاي الفترة</div>
                    <time />
                    <span className="amt">
                      <Sign v={d.was} />
                    </span>
                  </li>
                ) : null}
              </ol>
            ) : (
              <Empty t="ماكو حركة بهالفترة" say={d.was ? `الرصيد قبلها ${fmt(d.was)} د.ع.` : 'الطلب يطلع هنا من يوصل للزبون.'} />
            )}
          </div>
        )}
      </Wait>
      {ord ? <OrderSheet key={ord} id={ord} onClose={() => setOrd(null)} changed={re} /> : null}
    </>
  );
}
/** شلون طلع الرقم، بجملة */
export function told(x: Line, mine: boolean): string {
  const p = (n: number): string => fmt(Math.abs(n));
  const shop = mine ? 'عندك' : 'عند المحل';
  const cash = x.held === 'mall' ? 'الكاش عند المول' : `الكاش ${shop}`;
  if (x.kind === 'sale') return [`بضاعة ${p(x.goods)}`, x.off ? `خصم ${p(x.off)}` : '', `عمولة ${p(x.cut)}${x.pct ? ` (${fmt(x.pct)}%)` : ''}`, x.fee ? `توصيل ${p(x.fee)}` : '', `${cash} ${p(x.cash)}`].filter(Boolean).join('، ');
  if (x.kind === 'back') return [`رجعت بضاعة ${p(x.goods)}`, x.cut ? `ورجعت عمولتها ${p(x.cut)}` : '', `دفعها للزبون ${x.held === 'mall' ? 'المول' : mine ? 'محلك' : 'المحل'}: ${p(x.cash)}`].filter(Boolean).join('، ');
  if (x.kind === 'pay') return x.held === 'shop' ? (mine ? 'المول سلّمك' : 'المول سلّم المحل') : mine ? 'سلّمت المول' : 'المحل سلّم المول';
  return x.amount > 0 ? (mine ? 'انضاف إلك' : 'انضاف للمحل') : mine ? 'انحسب عليك' : 'انحسب على المحل';
}
function Settle({ sid, bal, name, phone, re }: { sid: string; bal: number; name: string; phone?: string; re: () => void }) {
  const [busy, run] = useAct();
  const [open, setOpen] = useState<'' | 'pay' | 'fix'>('');
  const [amt, setAmt] = useState<number | null>(Math.abs(bal));
  const [dir, setDir] = useState<'to' | 'from'>('to');
  const [note, setNote] = useState('');
  const shut = (): void => {
    setOpen('');
    setNote('');
  };
  const go = (): void =>
    void run(
      async () => {
        try {
          if (open === 'pay') await rpc('pay_shop', { sid, amt, upto: bal, note_: note });
          else await rpc('fix_shop', { sid, amt: (amt ?? 0) * (dir === 'to' ? 1 : -1), note_: note });
          shut();
        } finally {
          re();
          beat('notes');
        }
      },
      open === 'pay' ? 'انكتبت الدفعة ووصل خبر للمحل' : 'انكتب التصحيح ووصل خبر للمحل',
    );
  if (!open)
    return (
      <div className="row">
        {bal ? (
          <Btn y onClick={() => { setAmt(Math.abs(bal)); setOpen('pay'); }}>
            {bal > 0 ? 'سلّمت المحل' : 'استلمت من المحل'}
          </Btn>
        ) : null}
        <Btn className="ghost" onClick={() => { setAmt(null); setOpen('fix'); }}>
          تصحيح
        </Btn>
        {phone ? (
          <a className="btn ghost" href={wa(phone)} target="_blank" rel="noopener noreferrer">
            <Icon n="chat" />
            واتساب
          </a>
        ) : null}
      </div>
    );
  return (
    <div className="form">
      {open === 'fix' ? (
        <Seg
          l={[
            ['to', 'يزيد للمحل'],
            ['from', 'ينحسب على المحل'],
          ]}
          v={dir}
          set={setDir}
          label="اتجاه التصحيح"
        />
      ) : null}
      <Field t={open === 'pay' ? (bal > 0 ? `كم سلّمت ${name}؟` : `كم استلمت من ${name}؟`) : 'المبلغ'}>
        <Num v={amt} set={setAmt} unit="د.ع" max={open === 'pay' ? Math.abs(bal) : 1e9} />
      </Field>
      <Field t={open === 'pay' ? 'ملاحظة، اختياري' : 'السبب'} say={open === 'fix' ? 'يشوفه المحل بكشفه. السطر ما ينمسح، وإذا غلطت تصححه بسطر ثاني.' : undefined}>
        <input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="row">
        <Btn y busy={busy} disabled={!amt || (open === 'fix' && note.trim().length < 3)} onClick={go}>
          {open === 'pay' ? `ثبّت ${fmt(amt ?? 0)} د.ع` : 'ثبّت التصحيح'}
        </Btn>
        <Btn className="ghost" onClick={shut}>
          لا
        </Btn>
      </div>
    </div>
  );
}
function OwnCut({ sid, own, def, re }: { sid: string; own: number | null; def: number | null; re: () => void }) {
  const [busy, run] = useAct();
  const put = (v: number | null, t: string): void => void run(async () => { await rpc('set_cut', { sid, pct_: v }); re(); }, t);
  return (
    <div className="bar">
      <span>
        عمولة هذا المحل <b>{fmt(own ?? def ?? 0)}%</b>
        {own === null ? '، مثل النسبة العامة' : '، خاصة بيه'}
      </span>
      <span className="row">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            const t = await askText({ t: 'نسبة خاصة لهذا المحل', say: 'من 0 إلى 50. يوصله إشعار، وتنحسب على الطلبات اللي توصل من هسه.', field: 'النسبة %', yes: 'ثبّتها', need: true });
            const n = t === null ? null : Number(t.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632)).replace(/[٫,]/g, '.').replace(/[^\d.]/g, ''));
            if (n !== null) put(Number.isFinite(n) ? n : -1, 'تثبتت النسبة ووصل خبر للمحل');
          }}
        >
          غيّرها
        </button>
        {own !== null ? (
          <button type="button" disabled={busy} onClick={() => put(null, 'رجع على النسبة العامة')}>
            رجّعها للعامة
          </button>
        ) : null}
      </span>
    </div>
  );
}
