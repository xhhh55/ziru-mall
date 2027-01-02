'use client';
// الزبائن، التقييمات، الفريق، السجل، الإشعارات، وحسابي
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cnt, fmt, showPhone, when } from '@/lib/base';
import { can, leave, PERMS, readAll, setSound, soundOn, useAct, useApp, useLate, useLoad, useMe, ding, type Note, type Perm, type Role } from '~/lib/app';
import { ago, bday, DRILL, excel, wa } from '~/lib/data';
import { accounts, db, must, Oops, rpc } from '~/lib/db';
import { guard, same } from '~/lib/guard';
import { ask, askText, Btn, Empty, Field, Head, Money, Pager, Seek, Seg, Sheet, Switch, Wait } from './kit';
import { bareSay, Safe } from './Guard';
import { Secret } from './Login';
import { Pass, type NewPass } from './Pass';
import { Icon } from './Icon';
import { pushOff, pushOn, pushState, type PushState } from '~/lib/push';

/* ---------- الزبائن ---------- */
interface Person {
  ph: string;
  name: string;
  addr: string;
  n: number;
  x: number;
  v: number;
  t: number;
  acct: boolean;
}
export function People() {
  const { v } = useApp();
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const s = useLate(q.trim());
  const [busy, run] = useAct();
  const l = useLoad(() => rpc<{ n: number; rows: Person[] }>('people', { q: s, skip: at * 50 }), [s, at, v.orders]);
  const down = (): void =>
    void run(async () => {
      const all: Person[] = [];
      for (let i = 0; i < 10000; i += 50) {
        const r = await rpc<{ n: number; rows: Person[] }>('people', { q: s, skip: i });
        all.push(...r.rows);
        if (r.rows.length < 50) break;
      }
      await excel(`customers-${bday()}`, 'الزبائن', [['الاسم', 'الموبايل', 'العنوان', 'الطلبات', 'الملغية', 'المجموع'], ...all.map((p) => [p.name, p.ph, p.addr, p.n, p.x, p.v])]);
    });
  return (
    <>
      <Head t="الزبائن" say={l.d ? `${fmt(l.d.n)} زبون طلب من المول` : undefined}>
        <Btn className="ghost" i="save" busy={busy} disabled={!l.d?.n} onClick={down}>
          نزّلهم إكسل
        </Btn>
      </Head>
      <div className="tools">
        <Seek v={q} set={(x) => { setAt(0); setQ(x); }} ph="الاسم أو الموبايل" />
      </div>
      <Wait q={l}>
        {(d) =>
          d.rows.length ? (
            <>
              <div className="tbl" data-k="people">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">الزبون</th>
                      <th scope="col">العنوان</th>
                      <th scope="col">الطلبات</th>
                      <th scope="col">اشترى بـ</th>
                      <th scope="col">
                        <span className="vh">تواصل</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.rows.map((p) => (
                      <tr key={p.ph}>
                        <th scope="row">
                          <Link className="cover" href={`/orders/?t=all&q=${p.ph}`}>
                            {p.name}
                          </Link>
                          <small dir="ltr">{showPhone(p.ph)}</small>
                        </th>
                        <td>
                          {p.addr}
                          <small>
                            آخر طلب {ago(p.t)}
                            {p.acct ? '، عنده حساب' : ''}
                          </small>
                        </td>
                        <td>
                          {fmt(p.n)}
                          {p.x ? <small className="bad">{fmt(p.x)} ملغي</small> : null}
                        </td>
                        <td>
                          <Money v={p.v} small />
                        </td>
                        <td className="do">
                          <a className="ib" href={wa(p.ph)} target="_blank" rel="noopener noreferrer" aria-label={`واتساب ${p.name}`}>
                            <Icon n="chat" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager n={d.n} at={at} size={50} set={setAt} />
            </>
          ) : (
            <Empty t={s ? 'ماكو زبون بهذا الاسم' : 'بعد ماكو زبائن'} say={s ? undefined : 'أول ما أحد يطلب ينضاف هنا وحده.'} />
          )
        }
      </Wait>
    </>
  );
}

/* ---------- التقييمات ---------- */
interface Review {
  id: number;
  product_id: string;
  shop_id: string;
  name: string;
  stars: number;
  body: string;
  reply: string;
  hidden: boolean;
  created_at: string;
  products: { name: string } | null;
  shops: { name: string } | null;
}
export function Reviews() {
  const me = useMe();
  const boss = can(me, 'support');
  const { v } = useApp();
  const [tab, setTab] = useState<'all' | 'none' | 'low' | 'off'>('all');
  const [busy, run] = useAct();
  const q = useLoad(async () => {
    let r = db().from('reviews').select('id,product_id,shop_id,name,stars,body,reply,hidden,created_at,products(name),shops(name)').order('created_at', { ascending: false }).limit(200);
    if (tab === 'none') r = r.eq('reply', '').neq('body', '');
    if (tab === 'low') r = r.lte('stars', 2);
    if (tab === 'off') r = r.eq('hidden', true);
    if (me.shop) r = r.eq('shop_id', me.shop.id);
    return must(await r) as unknown as Review[];
  }, [tab, v.notes]);
  return (
    <>
      <Head t="التقييمات" say="بس اللي استلم المادة يكدر يقيّمها." />
      <Seg
        l={[
          ['all', 'الكل'],
          ['none', 'بلا رد'],
          ['low', 'نجمتين وأقل'],
          ['off', 'مخفية'],
        ]}
        v={tab}
        set={setTab}
        label="التقييمات"
      />
      <Wait q={q}>
        {(l) =>
          l.length ? (
            <ul className="revs">
              {l.map((r) => (
                <li key={r.id} data-off={r.hidden || undefined}>
                  <header>
                    <span className="stars" role="img" aria-label={`${r.stars} من 5`}>
                      {[1, 2, 3, 4, 5].map((i) => (
                        <span key={i} data-on={i <= r.stars || undefined}>
                          <Icon n="star" />
                        </span>
                      ))}
                    </span>
                    <small>
                      {r.name}، {ago(r.created_at)}
                    </small>
                  </header>
                  <b>{r.products?.name ?? 'مادة محذوفة'}</b>
                  {boss ? <small>{r.shops?.name}</small> : null}
                  {r.body ? <p>{r.body}</p> : <p className="mut">بلا كلام</p>}
                  {r.reply ? (
                    <blockquote>
                      <small>رد المحل</small>
                      {r.reply}
                    </blockquote>
                  ) : null}
                  <div className="row">
                    <Btn
                      className="sm ghost"
                      busy={busy}
                      onClick={async () => {
                        const t = await askText({ t: r.reply ? 'رد جديد مكان القديم' : 'ردك على التقييم', say: 'يطلع بصفحة المادة تحت التقييم.', yes: 'انشر الرد', no: 'رجوع', field: 'الرد', need: true });
                        if (t) void run(async () => { await rpc('reply_review', { rid: r.id, txt: t }); q.again(); }, 'انّشر الرد');
                      }}
                    >
                      {r.reply ? 'بدّل الرد' : 'رد عليه'}
                    </Btn>
                    {boss ? (
                      <button type="button" className="tx" disabled={busy} onClick={async () => { if (r.hidden || (await ask({ t: 'تخفي هذا التقييم؟', say: 'اخفي السب والأرقام الشخصية بس. التقييم السلبي الصحيح يخلي الناس تثق بالمول.', yes: 'اخفيه', bad: true }))) void run(async () => { await rpc('hide_review', { rid: r.id, h: !r.hidden }); q.again(); }, r.hidden ? 'رجع التقييم' : 'انخفى التقييم'); }}>
                        {r.hidden ? 'أظهره' : 'اخفيه'}
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty t="ماكو تقييمات هنا" say={tab === 'all' ? 'الزبون يقيّم بعد ما يوصله الطلب.' : undefined} />
          )
        }
      </Wait>
    </>
  );
}

/* ---------- الفريق والسواق ---------- */
interface Mate {
  user_id: string;
  role: Role;
  shop_id: string | null;
  email: string;
  name: string;
  phone: string;
  perms: Perm[];
  active: boolean;
  seen: string | null;
  mfa: boolean;
}
export function Team() {
  const sp = useSearchParams();
  const router = useRouter();
  const { v } = useApp();
  const add = sp.get('add');
  const [one, setOne] = useState<Mate | null>(null);
  const [pass, setPass] = useState<NewPass | null>(null);
  const q = useLoad(async () => (await accounts<{ team: Mate[] }>({ do: 'team' })).team, [v.shops]);
  const nm = useLoad(async () => new Map((must(await db().from('shops').select('id,name')) as { id: string; name: string }[]).map((s) => [s.id, s.name])), [v.shops]);
  const g = useLoad(guard, []);
  const [busy, run] = useAct();
  const go = (x: string | null): void => router.replace(x ? `/team/?add=${x}` : '/team/', { scroll: false });
  const list = (role: Role, t: string, none: string, l: Mate[]) => {
    const m = l.filter((x) => x.role === role);
    return (
      <section>
        <h2 className="h2">{t}</h2>
        {m.length ? (
          <ul className="team">
            {m.map((x) => (
              <li key={x.user_id} data-off={!x.active || undefined}>
                <div className="nm">
                  {role === 'owner' ? (
                    <b>{x.name || 'إنت'}</b>
                  ) : (
                    <button type="button" className="cover" onClick={() => setOne({ ...x, name: role === 'vendor' ? (nm.d?.get(x.shop_id ?? '') ?? 'محل') : x.name })}>
                      {role === 'vendor' ? (nm.d?.get(x.shop_id ?? '') ?? 'محل') : x.name}
                    </button>
                  )}
                  <small dir="ltr">{x.email}</small>
                </div>
                <small>{role === 'staff' ? x.perms.map((p) => PERMS[p][0]).join('، ') : role === 'driver' ? <bdi dir="ltr">{showPhone(x.phone)}</bdi> : ''}</small>
                <small>
                  {x.active ? (x.seen ? `دخل ${ago(x.seen)}` : 'بعد ما دخل') : 'موقوف'}
                  {x.mfa ? <small>بخطوتين</small> : null}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mut">{none}</p>
        )}
      </section>
    );
  };
  return (
    <>
      <Head t="الفريق والسواق" say="كل واحد يشوف شغله بس. الصلاحية تتأكد منها القاعدة، مو الشاشة.">
        <Btn className="ghost" i="truck" onClick={() => go('driver')}>
          سائق جديد
        </Btn>
        <Btn y i="plus" onClick={() => go('staff')}>
          موظف جديد
        </Btn>
      </Head>
      <Wait q={q}>
        {(l) => (
          <>
            {list('owner', 'صاحب السوق', '', l)}
            {list('staff', 'الموظفين', 'بعد ماكو موظفين. ضيف واحد للدعم أو للطلبات، وحدد شنو يشوف.', l)}
            {g.d && l.some((x) => x.role === 'staff') ? (
              <div className="fld must" data-row>
                <span>
                  كل موظف يدخل بخطوتين
                  <small>{g.d.mfa ? (g.d.must ? bareSay(g.d.bare ?? []) : 'كلمة السر وكود من موبايله. اللي ما يشغّله ما يشوف شي من اللوحة.') : 'شغّله على حسابك أول، من «حسابي».'}</small>
                </span>
                <Switch on={!!g.d.must} busy={busy || (!g.d.mfa && !g.d.must)} label="كل موظف يدخل بخطوتين" set={(on) => void (async () => {
                  if (on && g.d!.bare!.length && !(await ask({ t: 'تلزم كل الموظفين؟', say: `${g.d!.bare!.join('، ')}: اللوحة تطلب منهم يشغّلون الكود قبل ما يكملون شغلهم.`, yes: 'ألزمهم' }))) return;
                  await run(async () => { await rpc('guard_must', { on_: on }); g.again(); }, on ? 'صار إلزامي على الموظفين' : 'ما عاد إلزامي');
                })()} />
              </div>
            ) : null}
            {list('driver', 'السواق', 'بعد ماكو سواق.', l)}
            {list('vendor', 'أصحاب المحلات', 'حساب المحل ينفتح من صفحة المحلات.', l)}
          </>
        )}
      </Wait>
      {add === 'staff' || add === 'driver' ? <MateSheet key={add} role={add} m={null} onClose={() => go(null)} done={(p) => { go(null); q.again(); if (p) setPass(p); }} /> : null}
      {one?.role === 'vendor' ? <ShopKeys m={one} onClose={() => setOne(null)} done={() => { setOne(null); q.again(); }} /> : one ? <MateSheet key={one.user_id} role={one.role as 'staff'} m={one} onClose={() => setOne(null)} done={(p) => { setOne(null); q.again(); if (p) setPass(p); }} /> : null}
      {pass ? <Pass p={pass} onClose={() => setPass(null)} /> : null}
    </>
  );
}
/** ضاع موبايله: نطلّعه من كل الأجهزة، أو نشيل عنه الخطوة الثانية حتى يشغّلها على الجديد */
function Lost({ m, done, busy, run }: { m: Mate; done: () => void; busy: boolean; run: (f: () => Promise<void>, ok?: string) => Promise<boolean> }) {
  return (
    <>
      <Btn className="ghost sm" busy={busy} onClick={async () => { if (await ask({ t: `تطلّع ${m.name} من كل الأجهزة؟`, say: 'إذا ضاع موبايله أو بقى داخل بمكان ما يعرفه. يرجع يدخل بكلمة السر.', yes: 'طلّعه' })) void run(async () => { await rpc('kick_mate', { who: m.user_id }); done(); }, 'طلع من كل الأجهزة'); }}>
        طلّعه من أجهزته
      </Btn>
      {m.mfa ? (
        <Btn className="ghost sm" busy={busy} onClick={async () => { if (await ask({ t: `تشيل الخطوة الثانية عن ${m.name}؟`, say: 'تأكد إنه هو اللي يخابرك، صوته لو شوفه. يدخل بكلمة السر وحدها ويشغّلها على موبايله الجديد.', yes: 'شيلها', bad: true })) void run(async () => { await accounts({ do: 'unlock', id: m.user_id }); done(); }, 'انشالت. خليه يدخل ويشغّلها من جديد'); }}>
          ضاع موبايله وما عنده رموز
        </Btn>
      ) : null}
    </>
  );
}
function ShopKeys({ m, onClose, done }: { m: Mate; onClose: () => void; done: () => void }) {
  const [busy, run] = useAct();
  return (
    <Sheet title={m.name} say={<bdi dir="ltr">{m.email}</bdi>} onClose={onClose}>
      <section>
        <p>{m.seen ? `آخر دخول ${ago(m.seen)}` : 'بعد ما دخل للوحة'}{m.mfa ? '، ويدخل بخطوتين.' : '.'}</p>
        <p className="mut">كلمة السر ومعلومات المحل من صفحة المحل نفسه.</p>
        <div className="row">
          <Link className="btn ghost sm" href={`/shops/?id=${m.shop_id}`}>
            صفحة المحل
          </Link>
          <Lost m={m} done={done} busy={busy} run={run} />
        </div>
      </section>
    </Sheet>
  );
}
function MateSheet({ role, m, onClose, done }: { role: 'staff' | 'driver'; m: Mate | null; onClose: () => void; done: (p: NewPass | null) => void }) {
  const [f, setF] = useState({ name: m?.name ?? '', email: m?.email ?? '', phone: m?.phone ?? '', perms: m?.perms ?? (['orders'] as Perm[]) });
  const [first] = useState(JSON.stringify(f));
  const [busy, run] = useAct();
  const dirty = JSON.stringify(f) !== first;
  const phone = f.phone.trim() ? { phone: f.phone.trim() } : {};
  return (
    <Sheet
      title={m ? m.name : role === 'driver' ? 'سائق جديد' : 'موظف جديد'}
      say={m?.email}
      onClose={onClose}
      dirty={dirty}
      foot={
        <Btn
          y
          busy={busy}
          disabled={!dirty}
          onClick={() =>
            void run(async () => {
              if (m) {
                await accounts({ do: 'edit', id: m.user_id, name: f.name, phone: f.phone, ...(role === 'staff' ? { perms: f.perms } : {}) });
                done(null);
              } else {
                const r = await accounts<{ password: string }>({ do: 'add', role, email: f.email, name: f.name, phone: f.phone, perms: f.perms });
                done({ who: f.name.trim(), email: f.email.trim().toLowerCase(), password: r.password, ...phone });
              }
            }, m ? 'انحفظ' : undefined)
          }
        >
          {m ? 'احفظ' : 'سوي الحساب'}
        </Btn>
      }
    >
      <div className="form">
        <Field t="الاسم">
          <input value={f.name} maxLength={40} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        {m ? null : (
          <Field t="الإيميل" say="يدخل بيه للوحة">
            <input type="email" dir="ltr" maxLength={80} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Field>
        )}
        <Field t="الموبايل" say={role === 'driver' ? 'الزبون يشوفه من يصير طلبه بالطريق' : undefined}>
          <input type="tel" dir="ltr" maxLength={16} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        </Field>
        {role === 'staff' ? (
          <fieldset className="fld">
            <legend>شنو يشوف ويعدّل</legend>
            <ul className="perms">
              {(Object.entries(PERMS) as [Perm, [string, string]][]).map(([k, [t, s]]) => (
                <li key={k}>
                  <label>
                    <input type="checkbox" checked={f.perms.includes(k)} onChange={(e) => setF({ ...f, perms: e.target.checked ? [...f.perms, k] : f.perms.filter((x) => x !== k) })} />
                    <span>
                      <b>{t}</b>
                      <small>{s}</small>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        ) : null}
      </div>
      {m ? (
        <section className="sec">
          <div className="row">
            <Btn className="ghost sm" busy={busy} onClick={async () => { if (await ask({ t: 'تطلع كلمة سر جديدة؟', say: 'القديمة توگف، ويطلع من كل أجهزته.', yes: 'طلّعها' })) void run(async () => { const r = await accounts<{ password: string }>({ do: 'reset', id: m.user_id }); done({ who: m.name, email: m.email, password: r.password, ...phone }); }); }}>
              كلمة سر جديدة
            </Btn>
            <Lost m={m} done={() => done(null)} busy={busy} run={run} />
            <Btn className="ghost sm" busy={busy} onClick={async () => { if (!m.active || (await ask({ t: `توگف ${m.name}؟`, say: 'ما يكدر يدخل ولا يشوف شي لحد ما ترجّعه.', yes: 'وگفه', bad: true }))) void run(async () => { await accounts({ do: 'edit', id: m.user_id, active: !m.active }); done(null); }, m.active ? 'توگف الحساب' : 'رجع الحساب'); }}>
              {m.active ? 'وگفه' : 'رجّعه'}
            </Btn>
            <Btn className="red sm" busy={busy} onClick={async () => { if (await ask({ t: `تحذف حساب ${m.name}؟`, say: 'ما يرجع. طلباته وسجله يبقون.', yes: 'احذفه', bad: true })) void run(async () => { await accounts({ do: 'remove', id: m.user_id }); done(null); }, 'انحذف الحساب'); }}>
              احذفه
            </Btn>
          </div>
        </section>
      ) : null}
    </Sheet>
  );
}

/* ---------- السجل ---------- */
const ACT: Record<string, string> = {
  'shop.open': 'فتح محل',
  'shop.edit': 'عدّل محل',
  'shop.drop': 'حذف محل',
  'shop.demo': 'حذف محلات العرض',
  'shop.link': 'سوى حساب محل',
  'product.add': 'نزّل مادة',
  'product.edit': 'عدّل مادة',
  'product.import': 'رفع بضاعة من إكسل',
  'product.bulk': 'غيّر مجموعة مواد',
  'product.link': 'ربط مادة بمحلات',
  'product.move': 'نقل مواد لمحل',
  'product.drop': 'حذف مواد',
  'drill.done': 'خلّص طلب تجربة',
  'order.ok': 'قبل طلب',
  'order.prep': 'بدأ تجهيز',
  'order.ship': 'طلّع طلب',
  'order.done': 'وصّل طلب',
  'order.cancel': 'ألغى طلب',
  'order.items': 'نقّص كميات طلب',
  'order.driver': 'سلّم طلب لسائق',
  'cash.settle': 'استلم عهدة سائق',
  'ticket.done': 'خلّص محادثة',
  'ticket.open': 'فتح محادثة',
  'review.hide': 'أخفى أو أظهر تقييم',
  'team.add': 'ضاف حساب',
  'team.edit': 'عدّل حساب',
  'team.reset': 'طلّع كلمة سر',
  'me.reset': 'بدّل كلمة سره',
  'team.remove': 'حذف حساب',
  'team.kick': 'طلّع حساب من أجهزته',
  'team.unlock': 'شال الخطوة الثانية عن حساب',
  'guard.must': 'غيّر إلزام الدخول بخطوتين',
  'me.login': 'دخل من جهاز جديد',
  'me.mfa': 'شغّل الدخول بخطوتين',
  'me.mfa_off': 'طفّى الدخول بخطوتين',
  'me.spares': 'طلّع رموز احتياط جديدة',
  'me.spare': 'دخل برمز احتياط',
  'me.kick': 'طلّع أجهزة من حسابه',
  'money.cut': 'غيّر عمولة',
  'money.pay': 'كتب دفعة محل',
  'money.fix': 'صحّح حساب محل',
  'return.add': 'سجّل مرتجع',
  'return.ok': 'قبل مرتجع',
  'return.no': 'رفض مرتجع',
  'return.done': 'خلّص مرتجع',
  'coupon.add': 'سوى كوبون',
  'coupon.edit': 'عدّل كوبون',
  'coupon.drop': 'حذف كوبون',
};
export function Log() {
  const me = useMe();
  const [at, setAt] = useState(0);
  const [k, setK] = useState('');
  const q = useLoad(async () => {
    let r = db().from('audit').select('id,at,who,act,ref,info', { count: 'exact' }).order('id', { ascending: false }).range(at * 50, at * 50 + 49);
    if (k) r = r.like('act', `${k}.%`);
    const x = await r;
    if (x.error) throw x.error;
    return { n: x.count ?? 0, rows: x.data as { id: number; at: string; who: string; act: string; ref: string; info: string }[] };
  }, [at, k]);
  return (
    <>
      <Head t="السجل" say="منو سوى شنو ومتى. ما ينمسح ولا يتعدل، ويبقى سنة." />
      <Seg
        l={[
          ['', 'الكل'],
          ['order', 'الطلبات'],
          ['cash', 'عهدة السواق'],
          ['money', 'حسابات المحلات'],
          ['return', 'المرتجعات'],
          ['coupon', 'الكوبونات'],
          ['product', 'المنتجات'],
          ['shop', 'المحلات'],
          ['team', 'الحسابات'],
          ['me', 'الدخول'],
        ]}
        v={k}
        set={(x) => { setAt(0); setK(x); }}
        label="النوع"
      />
      <Wait q={q}>
        {(d) =>
          d.rows.length ? (
            <>
              <ul className="log">
                {d.rows.map((x) => (
                  <li key={x.id}>
                    <b>{x.who === me.email ? 'إنت' : x.who || 'النظام'}</b>
                    <span>
                      {ACT[x.act] ?? x.act}
                      <small>{x.act.startsWith('order') || x.act.startsWith('return') || x.act.startsWith('coupon') ? <bdi dir="ltr">{x.ref}</bdi> : null} {['shop.edit', 'product.bulk', 'me.mfa', 'me.mfa_off', 'me.spares', 'me.spare'].includes(x.act) ? '' : x.act === 'guard.must' ? (x.ref === 'on' ? 'شغّله' : 'طفّاه') : x.act === 'me.kick' ? cnt(Number(x.info), 'جهاز واحد', 'جهازين', 'أجهزة', 'جهاز') : x.act === 'product.import' ? x.info.replace(/^(\d+)\/(\d+)$/, '$1 جديدة، $2 تحدّثت') : x.info}</small>
                    </span>
                    <time>{when(x.at)}</time>
                  </li>
                ))}
              </ul>
              <Pager n={d.n} at={at} size={50} set={setAt} />
            </>
          ) : (
            <Empty t="بعد ماكو شي بالسجل" />
          )
        }
      </Wait>
    </>
  );
}

/* ---------- الإشعارات ---------- */
const to = (n: Note, role: Role): string => {
  if (n.kind === 'guard') return n.ref === 'me' ? '/me/' : '/watch/';
  if (role === 'driver') return '/';
  if (['order', 'status', 'cancel', 'drive'].includes(n.kind)) return `/orders/?id=${n.ref}`;
  if (n.kind === 'drill') return n.ref === DRILL ? `/orders/?id=${DRILL}` : '/';
  if (n.kind === 'quote') return `/quotes/?id=${n.ref}`;
  if (n.kind === 'ticket') return `/support/?id=${n.ref}`;
  if (n.kind === 'return') return `/returns/?id=${n.ref}`;
  if (n.kind === 'money') return '/money/';
  if (n.kind === 'join') return '/shops/';
  if (n.kind === 'stock') return `/products/?id=${n.ref}`;
  if (n.kind === 'review' || n.kind === 'reply') return '/reviews/';
  return '/';
};
export function Notes() {
  const me = useMe();
  const { notes } = useApp();
  const [seen] = useState(() => new Set(notes.filter((n) => !n.read).map((n) => n.id)));
  /* على القائمة نفسها مو عددها: تحميل قديم يوصل متأخر يرجّعها غير مقروءة */
  useEffect(() => {
    void readAll().catch(() => undefined);
  }, [notes]);
  return (
    <>
      <Head t="الإشعارات">
        <Link className="btn ghost" href="/me/">
          <Icon n="bell" />
          إعداد الإشعار
        </Link>
      </Head>
      {notes.length ? (
        <ul className="notes">
          {notes.map((n) => (
            <li key={n.id} data-new={seen.has(n.id) || undefined}>
              <Link href={to(n, me.role)}>
                <b>{n.title}</b>
                {n.body ? <span>{n.body}</span> : null}
                <small>{ago(n.created_at)}</small>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty t="بعد ماكو إشعارات" />
      )}
    </>
  );
}

/* ---------- حسابي ---------- */
const PUSH: Record<PushState, string> = {
  on: 'شغّال على هذا الجهاز. يوصلك حتى واللوحة مسدودة.',
  off: 'مسدود على هذا الجهاز.',
  blocked: 'المتصفح مانع الإشعارات. افتحها من إعدادات الموقع بالمتصفح.',
  home: 'على الآيفون: من زر المشاركة اختار «إضافة إلى الشاشة الرئيسية»، وافتح اللوحة من هناك وشغّله.',
  none: 'هذا المتصفح ما يدعم الإشعارات. جرّب كروم أو سفاري الجديد.',
};
export function Mine() {
  const me = useMe();
  const [ps, setPs] = useState<PushState | null>(null);
  const [snd, setSnd] = useState(true);
  const [old, setOld] = useState('');
  const [a, setA] = useState('');
  const [k, setK] = useState(0);
  const [busy, run] = useAct();
  useEffect(() => {
    setSnd(soundOn());
    void pushState().then(setPs);
  }, []);
  return (
    <>
      <Head t="حسابي" say={<bdi dir="ltr">{me.email}</bdi>}>
        <Btn className="ghost" i="out" onClick={async () => { if (await ask({ t: 'تطلع من الحساب؟', yes: 'اطلع' })) void leave(); }}>
          اطلع
        </Btn>
      </Head>
      <div className="narrow">
        <section className="sec">
          <div className="fld" data-row>
            <span>
              إشعار على الجهاز
              <small>{ps ? PUSH[ps] : 'يشيّك'}</small>
            </span>
            <Switch on={ps === 'on'} busy={busy || !ps || !['on', 'off'].includes(ps)} label="إشعار على الجهاز" set={(on) => void run(async () => setPs(await (on ? pushOn() : pushOff())), on ? undefined : 'توگف الإشعار')} />
          </div>
          <div className="fld" data-row>
            <span>
              صوت الطلب الجديد
              <small>واللوحة مفتوحة</small>
            </span>
            <Switch on={snd} label="صوت الطلب الجديد" set={(on) => { setSnd(on); setSound(on); if (on) ding(); }} />
          </div>
        </section>
        <Safe key={k} />
        {me.role === 'staff' ? (
          <section className="sec">
            <h3>صلاحيتك</h3>
            <p>{me.perms.map((p) => PERMS[p][0]).join('، ')}</p>
          </section>
        ) : null}
        <form
          className="sec form"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              /* نتأكد من القديمة حتى واحد لقى الجهاز مفتوح ما يغيّرها */
              if (!(await same(me.email, old))) throw new Oops('كلمة السر الحالية غلط');
              const { error } = await db().auth.updateUser({ password: a });
              if (error) throw error.code === 'same_password' ? new Oops('هاي نفس القديمة') : error.code === 'reauthentication_needed' ? new Oops('صارلك هواي داخل. اطلع وادخل من جديد، وبعدين غيّرها') : new Error('password');
              await rpc('did', { k: 'pass' }).catch(() => undefined);
              await rpc('kick');
              setK((x) => x + 1);
              setOld('');
              setA('');
            }, 'تغيّرت كلمة السر، وطلعت من باقي الأجهزة');
          }}
        >
          <h3>كلمة السر</h3>
          <Secret v={old} set={setOld} t="الحالية" />
          <Secret v={a} set={setA} t="الجديدة" fresh />
          <Btn type="submit" busy={busy} disabled={!old || a.length < 8}>
            غيّرها
          </Btn>
        </form>
      </div>
    </>
  );
}
