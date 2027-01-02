'use client';
// الواجهة والتواصل: ترتيب الرئيسية، الشريط، القطاعات، أرقام التواصل، وإيقاف الطلبات
import { useEffect, useState } from 'react';
import { asset, digits, phone } from '@/lib/base';
import { cleanConfig, SECTIONS, SECTORS, type Config, type Contact } from '@/lib/config';
import { BASE_GROUPS, DEPTS } from '@/lib/catalog';
import type { Extra } from '@/lib/types';
import { useAct, useApp, useLoad } from '~/lib/app';
import { shops, siteAll } from '~/lib/data';
import { media, Oops, rpc, wipe } from '~/lib/db';
import { ask, Btn, Empty, Field, Head, Seg, Sheet, Switch, Wait } from './kit';
import { GoPick, siteGet, siteSet } from './Ads';
import { Icon } from './Icon';
import { useUpload } from './Photo';

type Tab = 'home' | 'depts' | 'sectors' | 'contact' | 'stop';
const TABS: [Tab, string][] = [
  ['home', 'الصفحة الرئيسية'],
  ['depts', 'الأقسام'],
  ['sectors', 'سكني، تجاري، خدمي'],
  ['contact', 'التواصل'],
  ['stop', 'استلام الطلبات'],
];

export function SitePage() {
  const { v } = useApp();
  const [tab, setTab] = useState<Tab>('home');
  const q = useLoad(siteAll, [v.site]);
  return (
    <>
      <Head t="الواجهة والتواصل" say="أي تغيير هنا يطلع بالموقع خلال دقيقة، حتى عند اللي فاتحه هسه.">
        <a className="btn ghost" href={asset('home/')} target="_blank" rel="noopener">
          <Icon n="eye" />
          افتح الموقع
        </a>
      </Head>
      <Seg l={TABS} v={tab} set={setTab} label="شنو تعدّل" />
      <Wait q={q}>
        {(c) => (
          <div className="narrow">
            {tab === 'home' ? <HomeTab c={c} again={q.again} /> : tab === 'depts' ? <Depts c={c} again={q.again} /> : tab === 'sectors' ? <Sectors c={c} again={q.again} /> : tab === 'contact' ? <ContactTab c={c} again={q.again} /> : <Stop c={c} again={q.again} />}
          </div>
        )}
      </Wait>
    </>
  );
}
interface P {
  c: Config;
  again: () => void;
}
function HomeTab({ c, again }: P) {
  const [l, setL] = useState(c.home);
  const [st, setSt] = useState(c.strip);
  const [busy, run] = useAct();
  const { v } = useApp();
  const sl = useLoad(shops, [v.shops]);
  useEffect(() => {
    setL(c.home);
    setSt(c.strip);
  }, [c]);
  const same = JSON.stringify([l, st]) === JSON.stringify([c.home, c.strip]);
  const mv = (i: number, d: number): void => {
    const n = [...l];
    n.splice(i + d, 0, n.splice(i, 1)[0]!);
    setL(n);
  };
  return (
    <>
      <section className="sec">
        <h3>ترتيب الأقسام</h3>
        <ul className="ord">
          {l.map((x, i) => {
            const s = SECTIONS.find((y) => y.k === x.k)!;
            return (
              <li key={x.k} data-off={!x.on || undefined}>
                <span className="mv">
                  <button type="button" className="ib" disabled={i === 0} aria-label={`صعّد ${s.n}`} onClick={() => mv(i, -1)}>
                    <Icon n="up" />
                  </button>
                  <button type="button" className="ib dn" disabled={i === l.length - 1} aria-label={`نزّل ${s.n}`} onClick={() => mv(i, 1)}>
                    <Icon n="up" />
                  </button>
                </span>
                <div className="nm">
                  <b>{s.n}</b>
                  {s.free ? <input aria-label={`عنوان ${s.n}`} maxLength={40} placeholder={s.free} value={x.t} onChange={(e) => setL(l.map((y) => (y.k === x.k ? { ...y, t: e.target.value } : y)))} /> : null}
                </div>
                <Switch on={x.on} label={`${s.n} بالرئيسية`} set={(on) => setL(l.map((y) => (y.k === x.k ? { ...y, on } : y)))} />
              </li>
            );
          })}
        </ul>
      </section>
      <section className="sec form">
        <div className="fld" data-row>
          <span>
            شريط فوگ الموقع
            <small>خبر قصير: توصيل بغداد كلها، دوام العيد، تنزيلات</small>
          </span>
          <Switch on={st.on} set={(on) => setSt({ ...st, on })} label="شريط فوگ الموقع" />
        </div>
        {st.on ? (
          <>
            <Field t="الكلام">
              <input value={st.t} maxLength={90} onChange={(e) => setSt({ ...st, t: e.target.value })} />
            </Field>
            <Field t="وين يودّي">
              <GoPick v={st.go} set={(go) => setSt({ ...st, go })} shops={sl.d ?? []} />
            </Field>
          </>
        ) : null}
      </section>
      <div className="stick">
        <Btn
          y
          busy={busy}
          disabled={same}
          onClick={() =>
            void run(async () => {
              if (!l.some((x) => x.on)) throw new Oops('خلي قسم واحد مفتوح على الأقل');
              if (st.on && !st.t.trim()) throw new Oops('اكتب كلام الشريط أو سدّه');
              await siteSet('home', { list: l, strip: st });
              again();
            }, 'تغيّرت الرئيسية')
          }
        >
          احفظ
        </Btn>
        {same ? null : (
          <Btn className="ghost" onClick={() => { setL(c.home); setSt(c.strip); }}>
            رجّعها
          </Btn>
        )}
        <button type="button" className="tx" onClick={async () => { if (await ask({ t: 'ترجع الترتيب الأصلي؟', yes: 'رجّعه' })) setL(SECTIONS.map((s) => ({ k: s.k, on: true, t: '' }))); }}>
          الترتيب الأصلي
        </button>
      </div>
    </>
  );
}
/* ---------- الأقسام ---------- */
/** نقرا القائمة من جديد قبل كل حفظ، حتى ما نمسح قسم ضافه واحد ثاني */
async function putDepts(f: (l: Extra[]) => Extra[]): Promise<void> {
  const { depts } = await siteAll();
  try {
    await rpc('set_depts', { l: f(depts) });
  } catch (e) {
    if (e && typeof e === 'object' && 'message' in e && e.message === 'used') throw new Oops('القسم بيه مواد. انقلها لقسم ثاني من صفحة المنتجات وبعدين احذفه');
    throw e;
  }
  await siteAll();
}
function Depts({ c, again }: P) {
  const [at, setAt] = useState<Extra | 'new' | null>(null);
  return (
    <section className="sec">
      <header>
        <h3>أقسام ضفتها إنت</h3>
        <Btn y i="plus" className="sm" onClick={() => setAt('new')}>
          قسم جديد
        </Btn>
      </header>
      {c.depts.length ? (
        <ul className="dpl">
          {c.depts.map((d) => (
            <li key={d.k}>
              {d.ph ? <img src={media(d.ph)} alt="" width={96} height={60} loading="lazy" /> : <span className="nil"><Icon n="img" /></span>}
              <div className="nm">
                <button type="button" className="cover" onClick={() => setAt(d)}>
                  {d.n}
                </button>
                <small>{BASE_GROUPS.find((g) => g.k === d.g)?.n ? `داخل ${BASE_GROUPS.find((g) => g.k === d.g)!.n}` : 'قسم رئيسي لحاله'}</small>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty t="بعد ما ضفت قسم" say={`المول بيه ${Object.keys(DEPTS).length} قسم جاهز. إذا عندك بضاعة ما الها مكان بيهم، ضيف قسمها هنا ويطلع بالموقع والفلاتر وصفحة المنتج.`} />
      )}
      {at ? <DeptSheet key={at === 'new' ? 'new' : at.k} d={at === 'new' ? null : at} onClose={() => setAt(null)} done={again} /> : null}
    </section>
  );
}
function DeptSheet({ d, onClose, done }: { d: Extra | null; onClose: () => void; done: () => void }) {
  const [first] = useState<Extra>(() => d ?? { k: `x${crypto.randomUUID().replace(/-/g, '').slice(0, 7)}`, n: '', g: '', t: '', ph: null, s: [] });
  const [f, setF] = useState(first);
  const [busy, run] = useAct();
  const up = useUpload('pics', 1800);
  const dirty = JSON.stringify(f) !== JSON.stringify(first);
  const sec = f.s.length ? f.s : SECTORS.map((s) => s.k);
  const save = (): void =>
    void run(async () => {
      if (f.n.trim().length < 2) throw new Oops('اكتب اسم القسم');
      if (Object.entries(DEPTS).some(([k, n]) => k !== f.k && n.trim() === f.n.trim())) throw new Oops('هذا القسم موجود قبل');
      await putDepts((l) => (l.some((x) => x.k === f.k) ? l.map((x) => (x.k === f.k ? f : x)) : [...l, f]));
      if (first.ph && first.ph !== f.ph) await wipe([first.ph]);
      done();
      onClose();
    }, d ? 'انحفظ القسم' : 'انضاف القسم للموقع');
  return (
    <Sheet
      title={d ? d.n : 'قسم جديد'}
      onClose={onClose}
      dirty={dirty}
      foot={
        <>
          <Btn y busy={busy} disabled={!dirty} onClick={save}>
            {d ? 'احفظ' : 'ضيفه للموقع'}
          </Btn>
          {d ? (
            <Btn
              className="ghost"
              busy={busy}
              onClick={async () => {
                if (await ask({ t: `تحذف قسم ${d.n}؟`, say: 'ينشال من الموقع والفلاتر. إذا بيه مواد ما ينحذف لحد ما تنقلها.', yes: 'احذفه', bad: true })) void run(async () => { await putDepts((l) => l.filter((x) => x.k !== d.k)); if (d.ph) await wipe([d.ph]); done(); onClose(); }, 'انحذف القسم');
              }}
            >
              احذفه
            </Btn>
          ) : null}
        </>
      }
    >
      <div className="form">
        <Field t="اسم القسم">
          <input value={f.n} maxLength={24} placeholder="مسابح" onChange={(e) => setF({ ...f, n: e.target.value })} />
        </Field>
        <Field t="وين يطلع" say="داخل قسم رئيسي يطلع وياه بالفلتر. لحاله يطلع صورة كبيرة بالرئيسية.">
          <select value={f.g} onChange={(e) => setF({ ...f, g: e.target.value })}>
            <option value="">قسم رئيسي لحاله</option>
            {BASE_GROUPS.map((g) => (
              <option key={g.k} value={g.k}>
                داخل {g.n}
              </option>
            ))}
          </select>
        </Field>
        {f.g ? null : (
          <Field t="سطر يعرّفه">
            <input value={f.t} maxLength={90} placeholder="مضخات وفلاتر وكاشي مسابح" onChange={(e) => setF({ ...f, t: e.target.value })} />
          </Field>
        )}
        <div className="fld">
          <span>
            الصورة
            <small>بالعرض 1600×1000 أو أكبر. بلا صورة ناخذ صورة أول مادة بيه</small>
          </span>
          {f.ph ? <img className="dph" src={media(f.ph)} alt="" /> : null}
          <div className="row">
            <Btn className="ghost sm" i="cam" busy={up.busy} onClick={() => up.pick(false, ([ph]) => ph && setF((x) => ({ ...x, ph })))}>
              {f.ph ? 'بدّلها' : 'ارفع صورة'}
            </Btn>
            {f.ph ? (
              <button type="button" className="tx" onClick={() => setF({ ...f, ph: null })}>
                شيلها
              </button>
            ) : null}
          </div>
        </div>
        <fieldset className="fld">
          <legend>يخص</legend>
          <div className="seg wrap">
            {SECTORS.map((s) => (
              <button
                type="button"
                key={s.k}
                aria-pressed={sec.includes(s.k)}
                onClick={() => {
                  const n = sec.includes(s.k) ? sec.filter((x) => x !== s.k) : [...sec, s.k];
                  if (n.length) setF({ ...f, s: n.length === SECTORS.length ? [] : n });
                }}
              >
                {s.n}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      {up.input}
    </Sheet>
  );
}
function Sectors({ c, again }: P) {
  const [s, setS] = useState(c.sectors);
  const [busy, run] = useAct();
  useEffect(() => setS(c.sectors), [c]);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          await siteSet('sectors', s);
          again();
        }, 'انحفظت القطاعات');
      }}
    >
      <p className="mut">الزبون يختار شنو يجهّز، ويطلعله اللي يخصه. قطاع كل مادة يتحدد من صفحة المنتجات، والصورة من صفحة صور الموقع.</p>
      {SECTORS.map((x) => (
        <section className="sec" key={x.k}>
          <Field t="الاسم">
            <input value={s[x.k].n} maxLength={20} placeholder={x.n} onChange={(e) => setS({ ...s, [x.k]: { ...s[x.k], n: e.target.value } })} />
          </Field>
          <Field t="السطر اللي تحته">
            <input value={s[x.k].t} maxLength={120} placeholder={x.t} onChange={(e) => setS({ ...s, [x.k]: { ...s[x.k], t: e.target.value } })} />
          </Field>
        </section>
      ))}
      <div className="stick">
        <Btn type="submit" y busy={busy} disabled={JSON.stringify(s) === JSON.stringify(c.sectors)}>
          احفظ
        </Btn>
      </div>
    </form>
  );
}
const CF: [keyof Contact, string, string, boolean, string?][] = [
  ['phone', 'رقم الاتصال', '07', true],
  ['wa', 'رقم الواتساب', '07', true],
  ['mail', 'الإيميل', '', true],
  ['addr', 'العنوان', 'بغداد، ', false],
  ['hours', 'وقت الرد', 'كل يوم 9 ص إلى 9 م', false],
  ['insta', 'انستغرام', 'zirumall', true, 'اسم الحساب بس، بلا رابط'],
  ['fb', 'فيسبوك', 'zirumall', true],
  ['tiktok', 'تيك توك', 'zirumall', true],
];
function ContactTab({ c, again }: P) {
  const [f, setF] = useState(c.contact);
  const [busy, run] = useAct();
  useEffect(() => setF(c.contact), [c]);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          const n: Contact = { ...f };
          for (const k of ['phone', 'wa'] as const) {
            if (!digits(f[k])) n[k] = '';
            else {
              const p = phone(f[k]);
              if (!p) throw new Oops('الرقم لازم 11 رقم ويبدي بـ07');
              n[k] = p;
            }
          }
          for (const k of ['insta', 'fb', 'tiktok'] as const) {
            /* إذا لصق الرابط كله، ناخذ الاسم منه */
            n[k] = f[k].trim().replace(/^https?:\/\/[^/]+\//, '').replace(/^@/, '').replace(/[/?#].*$/, '');
            if (n[k] && !/^[\w.]{2,40}$/.test(n[k])) throw new Oops('اسم الحساب حروف إنكليزية وأرقام بس');
          }
          if (n.mail && !cleanConfig({ contact: n }).contact.mail) throw new Oops('الإيميل مو صحيح');
          await siteSet('contact', { ...n });
          again();
        }, 'انحفظ التواصل');
      }}
    >
      <p className="mut">يطلع بآخر الموقع وبصفحة الدعم. الخانة الفارغة ما تطلع.</p>
      {CF.map(([k, t, ph, ltr, say]) => (
        <Field key={k} t={t} say={say}>
          <input value={f[k]} dir={ltr ? 'ltr' : undefined} placeholder={ph} maxLength={120} inputMode={k === 'phone' || k === 'wa' ? 'tel' : undefined} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
        </Field>
      ))}
      <div className="stick">
        <Btn type="submit" y busy={busy} disabled={JSON.stringify(f) === JSON.stringify(c.contact)}>
          احفظ
        </Btn>
      </div>
    </form>
  );
}
function Stop({ c, again }: P) {
  const [why, setWhy] = useState(c.stop.t);
  const [busy, run] = useAct();
  useEffect(() => setWhy(c.stop.t), [c]);
  const put = (stop: boolean): void =>
    void run(async () => {
      const old = await siteGet('settings');
      await siteSet('settings', { ...old, stop, why });
      again();
    }, stop ? 'المول ما يستلم طلبات هسه' : 'رجع يستلم طلبات');
  return (
    <section className="sec form">
      <div className="fld" data-row>
        <span>
          المول يستلم طلبات
          <small>إذا توقف: الناس تتصفح وتضيف للسلة، والطلب ما ينرسل لحد ما ترجّعه</small>
        </span>
        <Switch
          on={!c.stop.on}
          busy={busy}
          label="المول يستلم طلبات"
          set={async (on) => {
            if (on || (await ask({ t: 'توگف استلام الطلبات؟', say: 'كل المحلات توگف، والزبون يشوف السبب اللي تكتبه.', yes: 'وگفها', bad: true }))) put(!on);
          }}
        />
      </div>
      <Field t="شنو نگول للزبون">
        <textarea rows={2} maxLength={160} placeholder="عطلة العيد، نرجع يوم الأحد." value={why} onChange={(e) => setWhy(e.target.value)} />
      </Field>
      <Btn className="sm" busy={busy} disabled={why === c.stop.t} onClick={() => put(c.stop.on)}>
        احفظ الكلام
      </Btn>
    </section>
  );
}
