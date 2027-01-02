'use client';
// الكوبونات: صاحب المول يسويها لكل المحلات أو لمحل والخصم عليه، والمحل يسويها لمحله والخصم عليه
import { useState } from 'react';
import { asset, fmt } from '@/lib/base';
import { useAct, useApp, useLoad, useMe } from '~/lib/app';
import { bday, excel, shops } from '~/lib/data';
import { rpc } from '~/lib/db';
import { ask, Btn, copy, Empty, Field, Head, Money, Num, Seg, Sheet, Switch, Wait } from './kit';

type Kind = 'pct' | 'sum' | 'fee';
interface Cp {
  code: string;
  shop: string | null;
  name: string | null;
  by: 'mall' | 'shop';
  kind: Kind;
  val: number;
  cap: number | null;
  min: number;
  most: number | null;
  each: number;
  from: string | null;
  till: string | null;
  live: boolean;
  note: string;
  st: string | null;
  n: number;
  off: number;
  sales: number;
}
const what = (c: Pick<Cp, 'kind' | 'val' | 'cap'>): string => (c.kind === 'fee' ? 'توصيل مجاني' : c.kind === 'sum' ? `خصم ${fmt(c.val)} د.ع` : `خصم ${fmt(c.val)}%${c.cap ? ` لحد ${fmt(c.cap)}` : ''}`);
const STATE: Record<string, [string, string]> = { cp_none: ['موقوف', 'cancel'], cp_soon: ['بعده ما بدا', ''], cp_old: ['خلصت مدته', ''], cp_full: ['خلص عدده', ''] };
const dm = (d: string): string => new Date(`${d}T12:00:00+03:00`).toLocaleDateString('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long' });
const when = (c: Cp): string => [c.from ? `من ${dm(c.from)}` : '', c.till ? `لحد ${dm(c.till)}` : ''].filter(Boolean).join(' ');

export function Coupons() {
  const me = useMe();
  const boss = me.role === 'owner';
  const { v } = useApp();
  const [at, setAt] = useState<Cp | 'new' | null>(null);
  const [busy, run] = useAct();
  const q = useLoad(() => rpc<Cp[]>('coupons_list'), [v.orders]);
  return (
    <>
      <Head t="الكوبونات" say={boss ? 'الكوبون اللي تسويه إنت خصمه على المول، وما ينقص من فلوس المحل.' : 'الزبون يكتب الكود وقت الطلب. الخصم من حسابك، وعمولة المول تنحسب بعده.'}>
        {q.d?.length ? (
          <Btn
            className="ghost"
            i="save"
            onClick={() =>
              void excel(`coupons-${bday()}`, 'الكوبونات', [
                ['الكود', 'لمنو', 'الخصم على', 'الخصم', 'أقل طلب', 'من', 'إلى', 'شغّال', 'انستعمل', 'خصم كلي', 'مبيعات جابها'],
                ...q.d!.map((c) => [c.code, c.name ?? 'كل المحلات', c.by === 'mall' ? 'المول' : 'المحل', what(c), c.min, c.from ?? '', c.till ?? '', c.live ? 'إي' : 'لا', c.n, c.off, c.sales]),
              ])
            }
          >
            إكسل
          </Btn>
        ) : null}
        <Btn y i="plus" onClick={() => setAt('new')}>
          كوبون جديد
        </Btn>
      </Head>
      <Wait q={q}>
        {(l) =>
          l.length ? (
            <ul className="acc cpl">
              {l.map((c) => {
                const st = c.st ? STATE[c.st] : undefined;
                return (
                  <li key={c.code} data-off={!c.live || undefined}>
                    <div className="nm">
                      <button type="button" className="cover" onClick={() => setAt(c)}>
                        <bdi dir="ltr">{c.code}</bdi>
                      </button>
                      <small>
                        {what(c)}
                        {c.min ? `، لطلب ${fmt(c.min)} وفوق` : ''}
                        {boss ? `، ${c.name ?? 'كل المحلات'}${c.by === 'shop' ? '، على حساب المحل' : ''}` : c.by === 'mall' ? '، على حساب المول' : ''}
                      </small>
                      {when(c) || c.note ? <small>{[when(c), c.note].filter(Boolean).join('، ')}</small> : null}
                    </div>
                    <p className="hold">
                      {c.n ? (
                        <>
                          {fmt(c.n)}
                          {c.most ? ` من ${fmt(c.most)}` : ''} طلب
                          <small>
                            خصم {fmt(c.off)}، وجاب <Money v={c.sales} small />
                          </small>
                        </>
                      ) : (
                        <small>{c.most ? `لـ${fmt(c.most)} طلب، بعد ما انستعمل` : 'بعد ما انستعمل'}</small>
                      )}
                    </p>
                    {st && c.live ? (
                      <span className="tag" data-s={st[1]}>
                        {st[0]}
                      </span>
                    ) : (
                      <span />
                    )}
                    {boss || c.by === 'shop' ? <Switch on={c.live} busy={busy} label={`الكوبون ${c.code} شغّال`} set={(on) => void run(async () => { await rpc('save_coupon', { c: { code: c.code, live: on } }); q.again(); }, on ? 'اشتغل الكوبون' : 'توقف الكوبون')} /> : <span />}
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty t="بعد ماكو كوبون" say="مثلاً خصم أول طلب، أو توصيل مجاني بأسبوع الافتتاح. الزبون يكتب الكود بصفحة الطلب والمجموع ينزل وحده." />
          )
        }
      </Wait>
      {at ? <Edit c={at === 'new' ? null : at} boss={boss} onClose={() => setAt(null)} saved={() => { q.again(); setAt(null); }} /> : null}
    </>
  );
}
/** بلا حروف تنخلط: O و0، I و1 */
const random = (): string => Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
function Edit({ c, boss, onClose, saved }: { c: Cp | null; boss: boolean; onClose: () => void; saved: () => void }) {
  const old = { code: c?.code ?? '', kind: c?.kind ?? ('pct' as Kind), val: c && c.kind !== 'fee' ? c.val : null, cap: c?.cap ?? null, min: c?.min || null, most: c?.most ?? null, each: c?.each ?? 1, from: c?.from ?? '', till: c?.till ?? '', shop: c?.shop ?? '', note: c?.note ?? '' };
  const [f, setF] = useState(old);
  const [busy, run] = useAct();
  const sl = useLoad(async () => (boss ? (await shops()).filter((s) => !s.demo) : []), [boss]);
  /* كوبون المحل: الإدارة تشوفه وتوقفه بس. وكوبون المول: المحل يشوفه بس */
  const lock = !!c && (boss ? c.by === 'shop' : c.by === 'mall');
  const same = JSON.stringify(f) === JSON.stringify(old);
  const bad = !/^[A-Z0-9]{3,16}$/.test(f.code) ? 'الكود 3 إلى 16 حرف إنكليزي أو رقم' : f.kind === 'pct' && !(f.val && f.val >= 1 && f.val <= 90) ? 'النسبة من 1 إلى 90' : f.kind === 'sum' && !(f.val && f.val >= 250) ? 'المبلغ 250 وفوق' : f.from && f.till && f.till < f.from ? 'تاريخ النهاية قبل البداية' : '';
  /* مبلغ ثابت على طلب أصغر منه يصير بلاش */
  const free = f.kind === 'sum' && f.val && (f.min ?? 0) <= f.val;
  const save = (): void =>
    void run(async () => {
      await rpc('save_coupon', { c: { ...f, val: f.val ?? 0, cap: f.kind === 'pct' ? f.cap : null, min: f.min ?? 0, ...(c ? {} : { new: 'true' }), ...(boss ? {} : { shop: undefined }) } });
      saved();
    }, c ? 'انحفظ الكوبون' : 'صار الكوبون جاهز');
  return (
    <Sheet
      title={c ? <bdi dir="ltr">{c.code}</bdi> : 'كوبون جديد'}
      say={c ? (c.n ? `انستعمل ${fmt(c.n)} مرة. التغيير على الطلبات الجاية بس.` : 'بعد ما انستعمل') : undefined}
      onClose={onClose}
      dirty={!same}
      foot={
        lock ? null : (
          <>
            <Btn y busy={busy} disabled={!!bad || (!!c && same)} onClick={save}>
              {c ? 'احفظ' : 'سوّي الكوبون'}
            </Btn>
            {c && !c.n ? (
              <Btn className="ghost" busy={busy} onClick={async () => { if (await ask({ t: `تحذف ${c.code}؟`, yes: 'احذفه', bad: true })) void run(async () => { await rpc('drop_coupon', { k: c.code }); saved(); }, 'انحذف الكوبون'); }}>
                احذفه
              </Btn>
            ) : null}
          </>
        )
      }
    >
      {lock ? <p className="bar">{boss ? 'هذا كوبون المحل وخصمه عليه. تكدر توقفه من القائمة بس.' : 'هذا كوبون المول لمحلك، وخصمه على المول. ما ينقص من فلوسك.'}</p> : null}
      <fieldset className="form" disabled={lock}>
        {c ? null : (
          <div className="row code">
            <Field t="الكود" say="حروف إنكليزية وأرقام، مثل OPEN10">
              <input dir="ltr" maxLength={16} autoComplete="off" spellCheck={false} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} />
            </Field>
            <Btn className="ghost" onClick={() => setF({ ...f, code: random() })}>
              طلّعلي كود
            </Btn>
          </div>
        )}
        <div className="fld">
          <span>شنو يخصم</span>
          <Seg
            l={[
              ['pct', 'نسبة'],
              ['sum', 'مبلغ ثابت'],
              ['fee', 'التوصيل'],
            ]}
            v={f.kind}
            set={(kind) => setF({ ...f, kind, val: null })}
            label="نوع الخصم"
          />
        </div>
        {f.kind === 'pct' ? (
          <div className="two">
            <Field t="النسبة">
              <Num v={f.val} set={(val) => setF({ ...f, val })} max={90} unit="%" />
            </Field>
            <Field t="أكثر خصم للطلب" say="فارغ = بلا سقف">
              <Num v={f.cap} set={(cap) => setF({ ...f, cap })} unit="د.ع" />
            </Field>
          </div>
        ) : f.kind === 'sum' ? (
          <Field t="المبلغ" say="ينخصم من طلب واحد حتى لو السلة من كذا محل">
            <Num v={f.val} set={(val) => setF({ ...f, val })} max={1e7} unit="د.ع" />
          </Field>
        ) : (
          <p className="mut">{boss ? 'أجرة التوصيل يتحملها المول، واللي وصّل ياخذ أجرته كاملة.' : 'أجرة التوصيل تتحملها إنت.'}</p>
        )}
        <Field t="أقل مجموع مواد" say={free ? 'بلا حد أدنى أكبر من المبلغ، ممكن واحد ياخذ بضاعة بلاش.' : 'من المحل الواحد، بلا التوصيل'}>
          <Num v={f.min} set={(min) => setF({ ...f, min })} unit="د.ع" ph="بلا حد" />
        </Field>
        <div className="two">
          <Field t="كم طلب بالكل" say="فارغ = بلا حد">
            <Num v={f.most} set={(most) => setF({ ...f, most })} max={100000} unit="طلب" />
          </Field>
          <Field t="كم مرة لكل زبون">
            <Num v={f.each} set={(each) => setF({ ...f, each: each || 1 })} max={50} unit="مرة" />
          </Field>
        </div>
        <div className="two">
          <Field t="يبدي" say="فارغ = هسه">
            <input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
          </Field>
          <Field t="ينتهي" say="لآخر هذا اليوم">
            <input type="date" value={f.till} min={f.from || undefined} onChange={(e) => setF({ ...f, till: e.target.value })} />
          </Field>
        </div>
        {boss ? (
          <Field t="لمنو">
            <select value={f.shop} onChange={(e) => setF({ ...f, shop: e.target.value })}>
              <option value="">كل المحلات</option>
              {sl.d?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field t="ملاحظة إلك" say="الزبون ما يشوفها">
          <input maxLength={120} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
        {bad && !same ? <p className="mut">{bad}</p> : null}
      </fieldset>
      {c?.live ? (
        <section className="sec">
          <h3>خبّر الزباين</h3>
          <div className="row">
            <Btn className="ghost sm" i="dup" onClick={() => void run(() => copy(`${what(c)} من ZIRU MALL بكود ${c.code}${c.min ? `، لطلب ${fmt(c.min)} د.ع وفوق` : ''}${c.till ? `، لحد ${dm(c.till)}` : ''}\n${location.origin}${asset(c.shop ? `store/?id=${c.shop}` : 'home/')}`), 'انّسخ الكلام')}>
              انسخ رسالة جاهزة
            </Btn>
          </div>
        </section>
      ) : null}
    </Sheet>
  );
}
