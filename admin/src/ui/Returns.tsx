'use client';
// المرتجعات: قبول أو رفض بسبب، وبعدها رجعت الفلوس أو تبدلت المادة. المخزون والحساب يتصححون وحدهم
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fmt, qty, showPhone, when } from '@/lib/base';
import type { Return, Why } from '@/lib/types';
import { can, useAct, useApp, useLoad, useMe } from '~/lib/app';
import { ago, wa, type OrderRow } from '~/lib/data';
import { rpc } from '~/lib/db';
import { askText, Btn, Empty, Field, Head, Money, Num, Seg, Sheet, Switch, Wait } from './kit';
import { siteAll } from '~/lib/data';
import { Icon } from './Icon';

export interface Ret extends Omit<Return, 'items'> {
  note: string;
  order: string;
  shop: string;
  name: string;
  cust: { name: string; phone: string; addr: string };
  items: { n: number; i: string; name: string; u: string; p: number; q: number }[];
  payer: 'mall' | 'shop' | null;
  stocked: boolean | null;
  staff: boolean;
  /** بضاعة، حصتها من الخصم، الصافي، وكم باقي من أجرة التوصيل يرجع */
  sum: { goods: number; part: number; net: number; fee: number } | null;
  cp: { code: string } | null;
  driven: boolean;
  pics: number;
}
const WHY: Record<Why, string> = { broken: 'مكسورة أو خربانة', wrong: 'مو اللي طلبه', less: 'ناقصة', mind: 'غيّر رأيه', other: 'سبب ثاني' };
const ST: Record<Return['st'], string> = { new: 'ينتظر جوابك', ok: 'مقبول، ينتظر البضاعة', done: 'خلص', no: 'مرفوض', off: 'بطّله الزبون' };
const TAG: Record<Return['st'], string> = { new: 'new', ok: 'ship', done: 'done', no: 'cancel', off: '' };
const end = (r: Ret): string => (r.st === 'done' ? (r.how === 'swap' ? 'تبدلت المادة' : `رجع ${fmt(r.paid)} د.ع من ${r.payer === 'mall' ? 'المول' : 'المحل'}`) : ST[r.st]);

export function Returns() {
  const me = useMe();
  const { v } = useApp();
  const sp = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState<'open' | 'shut'>('open');
  const q = useLoad(() => rpc<Ret[]>('returns_list', { st: tab }), [tab, v.orders, v.notes]);
  const id = sp.get('id');
  const show = (x: number | null): void => router.replace(x ? `/returns/?id=${x}` : '/returns/', { scroll: false });
  const boss = can(me, 'orders');
  return (
    <>
      <Head t="المرتجعات" say={boss ? 'المحل يجاوب الزبون. وإذا رفض وللزبون حق، تكدر تقلبها لقبول.' : 'جاوب الزبون بسرعة، والإدارة تشوف جوابك.'} />
      <Seg
        l={[
          ['open', 'المفتوحة', (me.n.rets ?? 0) + (me.n.back ?? 0)],
          ['shut', 'اللي خلصت'],
        ]}
        v={tab}
        set={setTab}
        label="حالة المرتجع"
      />
      <Wait q={q}>
        {(l) =>
          l.length ? (
            <ul className="acc">
              {l.map((r) => (
                <li key={r.id}>
                  <div className="nm">
                    <button type="button" className="cover" onClick={() => show(r.id)}>
                      {r.items.map((i) => `${qty(i.q, i.u)} ${i.name}`).join('، ')}
                    </button>
                    <small>
                      {WHY[r.why]}، {boss ? `${r.name}، ` : ''}
                      {ago(r.t)}
                      {r.pics ? (r.pics === 1 ? '، ويا صورة' : r.pics === 2 ? '، ويا صورتين' : `، ويا ${fmt(r.pics)} صور`) : ''}
                    </small>
                  </div>
                  <span className="tag" data-s={TAG[r.st]}>
                    {ST[r.st]}
                  </span>
                  <p className="hold">{r.sum ? <Money v={r.sum.net} small /> : r.st === 'done' && r.how === 'money' ? <Money v={r.paid} small /> : null}</p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty t={tab === 'open' ? 'ماكو مرتجع ينتظر' : 'بعد ماكو مرتجع خلص'} say="الزبون يطلبه من صفحة «طلباتي»، أو تسجله إنت من الطلب نفسه." />
          )
        }
      </Wait>
      {id ? <ReturnSheet key={id} id={Number(id)} onClose={() => show(null)} changed={q.again} /> : null}
    </>
  );
}

export function ReturnSheet({ id, oid, onClose, changed }: { id: number; oid?: string; onClose: () => void; changed: () => void }) {
  const me = useMe();
  const boss = can(me, 'orders');
  const q = useLoad(async () => (await rpc<Ret[]>('returns_list', oid ? { oid } : {})).find((r) => r.id === id) ?? null, [id]);
  const [busy, run] = useAct();
  const [how, setHow] = useState<'' | 'money' | 'swap'>('');
  const go = (f: () => Promise<unknown>, t: string): Promise<boolean> =>
    run(async () => {
      await f();
      q.again();
      changed();
    }, t);
  const r = q.d;
  return (
    <Sheet
      title="مرتجع"
      say={r ? `${r.name}، طلبه ${ago(r.t)}` : undefined}
      onClose={onClose}
      foot={
        r?.st === 'new' ? (
          <>
            <Btn y busy={busy} onClick={() => void go(() => rpc('judge_return', { rid: id, yes: true }), 'انقبل الإرجاع ووصل خبر للزبون')}>
              اقبل الإرجاع
            </Btn>
            <Btn
              className="ghost"
              busy={busy}
              onClick={async () => {
                const t = await askText({ t: 'ليش ترفض الإرجاع؟', say: 'الزبون يشوف السبب مثل ما تكتبه، ويكدر يراسل الإدارة.', quick: ['المادة مستعملة أو متركبة', 'خلصت مدة الإرجاع', 'مقصوصة أو مخلوطة بطلبه'], field: 'السبب', need: true, yes: 'ارفض', bad: true });
                if (t) void go(() => rpc('judge_return', { rid: id, yes: false, why: t }), 'انرفض، والسبب وصل للزبون');
              }}
            >
              ارفض
            </Btn>
          </>
        ) : r?.st === 'ok' && !how ? (
          <>
            <Btn y onClick={() => setHow('money')}>
              رجعت الفلوس
            </Btn>
            <Btn className="ghost" onClick={() => setHow('swap')}>
              تبدلت المادة
            </Btn>
          </>
        ) : r?.st === 'no' && boss ? (
          <Btn
            busy={busy}
            onClick={async () => {
              const t = await askText({ t: 'تقلب الرفض لقبول؟', say: 'يوصل خبر للزبون وللمحل، ويصير المرتجع مفتوح.', field: 'ملاحظة للمحل وللزبون، اختياري', yes: 'اقبله' });
              if (t !== null) void go(() => rpc('judge_return', { rid: id, yes: true, why: t }), 'انقبل الإرجاع');
            }}
          >
            للزبون حق، اقبله
          </Btn>
        ) : null
      }
    >
      <Wait q={q}>
        {(x) =>
          x === null ? (
            <Empty t="المرتجع ما موجود" />
          ) : (
            <>
              <section className="osum">
                <div>
                  <span className="tag" data-s={TAG[x.st]}>
                    {ST[x.st]}
                  </span>
                  <span className="tag">{WHY[x.why]}</span>
                </div>
                {x.st === 'done' ? <strong>{x.how === 'money' ? <Money v={x.paid} /> : 'تبديل'}</strong> : x.sum ? <strong><Money v={x.sum.net} /></strong> : null}
                {x.st === 'done' ? (
                  <p>
                    {end(x)}، {when(x.up)}
                  </p>
                ) : null}
                {x.say && x.st !== 'ok' ? <p className={x.st === 'no' ? 'bar bad' : 'mut'}>{x.say}</p> : null}
              </section>
              {how && x.st === 'ok' ? <Close r={x} how={how} boss={boss} busy={busy} back={() => setHow('')} go={async (a, t) => { if (await go(() => rpc('close_return', { rid: id, ...a }), t)) setHow(''); }} /> : null}
              <section className="sec">
                <h3>شنو يرجع</h3>
                <ul className="its">
                  {x.items.map((i) => (
                    <li key={i.n}>
                      <div>
                        <b>{i.name}</b>
                        <small>
                          {fmt(i.p)} لكل {i.u}
                        </small>
                      </div>
                      <span>{qty(i.q, i.u)}</span>
                      <span className="amt">{fmt(i.p * i.q)}</span>
                    </li>
                  ))}
                  {x.sum?.part ? (
                    <li className="fee">
                      <div>حصتها من خصم الكوبون {x.cp ? <bdi dir="ltr">{x.cp.code}</bdi> : null}</div>
                      <span className="amt">
                        <bdi dir="ltr">-{fmt(x.sum.part)}</bdi>
                      </span>
                    </li>
                  ) : null}
                </ul>
                {x.note ? <blockquote>{x.note}</blockquote> : null}
                {x.pics ? <Pics id={x.id} n={x.pics} /> : x.st === 'new' && !x.staff && (x.why === 'broken' || x.why === 'wrong') ? <p className="mut">الزبون ما رفع صورة. اطلبها منه بواتساب قبل ما ترفض.</p> : null}
              </section>
              <section className="sec">
                <h3>الزبون</h3>
                <p className="who">
                  <b>{x.cust.name}</b>
                  <span dir="ltr">{showPhone(x.cust.phone)}</span>
                </p>
                <p>{x.cust.addr}</p>
                <div className="row">
                  <a className="btn ghost sm" href={`tel:${x.cust.phone}`}>
                    <Icon n="tel" />
                    اتصل
                  </a>
                  <a className="btn ghost sm" href={wa(x.cust.phone)} target="_blank" rel="noopener noreferrer">
                    <Icon n="chat" />
                    واتساب
                  </a>
                  {oid ? null : (
                    <Link className="btn ghost sm" href={`/orders/?id=${x.order}`}>
                      <Icon n="cart" />
                      الطلب
                    </Link>
                  )}
                </div>
              </section>
            </>
          )
        }
      </Wait>
    </Sheet>
  );
}
function Close({ r, how, boss, busy, back, go }: { r: Ret; how: 'money' | 'swap'; boss: boolean; busy: boolean; back: () => void; go: (a: Record<string, unknown>, t: string) => Promise<void> }) {
  const s = r.sum!;
  const fault = r.why !== 'mind';
  const rules = useLoad(async () => (await siteAll()).rules, []);
  const [fee, setFee] = useState(false);
  const [paid, setPaid] = useState<number | null>(s.net);
  const [payer, setPayer] = useState<'mall' | 'shop'>(r.driven ? 'mall' : 'shop');
  const [stock, setStock] = useState(!fault);
  const [note, setNote] = useState('');
  /* صفحة الإرجاع بالموقع توعد الزبون بأجرة التوصيل إذا الغلط مو منه */
  useEffect(() => {
    if (rules.d?.fee && fault && s.fee) {
      setFee(true);
      setPaid(s.net + s.fee);
    }
  }, [rules.d, fault, s]);
  const max = s.net + s.fee;
  const less = (paid ?? 0) < s.net;
  return (
    <section className="sec form closeb">
      <h3>{how === 'money' ? 'رجعت الفلوس للزبون' : 'تبدلت المادة'}</h3>
      {how === 'money' ? (
        <>
          {s.fee ? (
            <div className="fld" data-row>
              <span>
                ترجع أجرة التوصيل {fmt(s.fee)}
                <small>{rules.d?.fee && fault ? 'شروط المول توعد الزبون بيها إذا الغلط مو منه' : 'اختياري'}</small>
              </span>
              <Switch on={fee} label="ترجع أجرة التوصيل" set={(x) => { setFee(x); setPaid(s.net + (x ? s.fee : 0)); }} />
            </div>
          ) : null}
          <Field t="كم رجع للزبون" say={`أكثر شي ${fmt(max)} د.ع`}>
            <Num v={paid} set={setPaid} unit="د.ع" max={max} />
          </Field>
          {boss ? (
            <div className="fld">
              <span>من فلوس منو؟</span>
              <Seg
                l={[
                  ['shop', 'المحل دفعها'],
                  ['mall', 'المول دفعها'],
                ]}
                v={payer}
                set={setPayer}
                label="منو دفع"
              />
            </div>
          ) : null}
        </>
      ) : (
        <p className="mut">المحل ينطي وحدة بدلها، فتنقص من المخزون وحدها. ماكو فلوس ترجع.</p>
      )}
      <div className="fld" data-row>
        <span>
          الراجعة تصلح للبيع
          <small>ترجع لعدد المخزون</small>
        </span>
        <Switch on={stock} label="الراجعة تصلح للبيع" set={setStock} />
      </div>
      <Field t={how === 'money' && less ? 'ليش أقل من قيمتها؟' : 'ملاحظة، اختياري'}>
        <input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="row">
        <Btn
          y
          busy={busy}
          disabled={how === 'money' && (paid === null || (less && note.trim().length < 3))}
          onClick={() => void go({ how_: how, paid_: how === 'money' ? paid : 0, payer_: how === 'money' ? payer : null, stock_: stock, why: note }, how === 'money' ? `رجع ${fmt(paid ?? 0)} د.ع، والحساب تصحح` : 'انكتب التبديل')}
        >
          {how === 'money' ? `ثبّت ${fmt(paid ?? 0)} د.ع` : 'ثبّت التبديل'}
        </Btn>
        <Btn className="ghost" onClick={back}>
          ارجع
        </Btn>
      </div>
    </section>
  );
}
function Pics({ id, n }: { id: number; n: number }) {
  const q = useLoad(async () => (await rpc<string[]>('return_photos', { rid: id })).map((b) => `data:image/${b.startsWith('UklG') ? 'webp' : 'jpeg'};base64,${b}`), [id]);
  return (
    <div className="qpic">
      {q.d
        ? q.d.map((s, i) => (
            <a key={i} href={s} download={`return-${id}-${i + 1}.jpg`} aria-label={`نزّل الصورة ${i + 1}`}>
              <img src={s} alt={`صورة المرتجع ${i + 1}`} />
            </a>
          ))
        : Array.from({ length: n }, (_, i) => <i key={i} />)}
    </div>
  );
}

/** داخل ورقة الطلب: مرتجعاته، وتسجيل واحد جديد إذا الزبون اتصل أو رجّع على الباب */
export function OrderReturns({ o, changed }: { o: OrderRow; changed: () => void }) {
  const q = useLoad(() => rpc<Ret[]>('returns_list', { oid: o.id }), [o.id, o.refund]);
  const [add, setAdd] = useState<Record<number, number> | null>(null);
  const [why, setWhy] = useState<Why>('broken');
  const [note, setNote] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [busy, run] = useAct();
  const l = (q.d ?? []).filter((r) => r.st !== 'off');
  const gone = (n: number): number => l.filter((r) => r.st === 'done' && r.how === 'money').reduce((a, r) => a + (r.items.find((i) => i.n === n)?.q ?? 0), 0);
  const can = !l.some((r) => r.st === 'new' || r.st === 'ok') && o.data.items.some((i, n) => i.q - gone(n + 1) > 0);
  const re = (): void => {
    q.again();
    changed();
  };
  if (!q.d) return null;
  return (
    <>
    <section className="sec">
      <header>
        <h3>الإرجاع</h3>
        {can && !add ? (
          <button type="button" className="tx" onClick={() => setAdd({})}>
            سجّل إرجاع
          </button>
        ) : null}
      </header>
      {l.map((r) => (
        <p key={r.id} className="retl">
          <span>
            {r.items.map((i) => `${qty(i.q, i.u)} ${i.name}`).join('، ')}
            <small>{end(r)}</small>
          </span>
          <Btn className={r.st === 'new' ? 'sm' : 'ghost sm'} onClick={() => setOpen(r.id)}>
            {r.st === 'new' ? 'جاوب' : 'افتحه'}
          </Btn>
        </p>
      ))}
      {!l.length && !add ? <p className="mut">ماكو مرتجع على هذا الطلب.</p> : null}
      {add ? (
        <div className="form">
          <ul className="its">
            {o.data.items.map((i, n) => {
              const max = +(i.q - gone(n + 1)).toFixed(3);
              return max > 0 ? (
                <li key={n}>
                  <b>{i.n}</b>
                  <Num v={add[n + 1] ?? 0} set={(v) => setAdd({ ...add, [n + 1]: Math.min(max, v ?? 0) })} dec max={max} unit={i.u} label={`كم يرجع من ${i.n}`} />
                  <span className="amt">{fmt(i.p * (add[n + 1] ?? 0))}</span>
                </li>
              ) : null;
            })}
          </ul>
          <Seg wrap l={(Object.entries(WHY) as [Why, string][]).map(([k, t]) => [k, t] as const)} v={why} set={setWhy} label="السبب" />
          <Field t="ملاحظة، اختياري">
            <input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="row">
            <Btn
              y
              busy={busy}
              disabled={!Object.values(add).some((x) => x > 0)}
              onClick={() =>
                void run(async () => {
                  const rid = await rpc<number>('add_return', { oid: o.id, r: { why, note, items: Object.entries(add).flatMap(([n, x]) => (x > 0 ? [{ n: Number(n), q: x }] : [])) } });
                  setAdd(null);
                  setNote('');
                  re();
                  setOpen(rid);
                })
              }
            >
              سجّله
            </Btn>
            <Btn className="ghost" onClick={() => setAdd(null)}>
              لا
            </Btn>
          </div>
        </div>
      ) : null}
    </section>
      {open ? <ReturnSheet key={open} id={open} oid={o.id} onClose={() => setOpen(null)} changed={re} /> : null}
    </>
  );
}
