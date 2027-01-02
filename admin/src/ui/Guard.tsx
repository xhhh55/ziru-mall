'use client';
// الدخول بخطوتين والأجهزة: شاشة الكود، التفعيل، رموز الاحتياط، وطرد جهاز
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { cnt, fmt, when } from '@/lib/base';
import { scan } from '@/lib/qr';
import { enter, hush, leave, toast, useAct, useLoad, useMe, type Load } from '~/lib/app';
import { ago, save } from '~/lib/data';
import { rpc } from '~/lib/db';
import { begin, digits, finish, guard, more, off, spare, step, type Fresh, type Guard } from '~/lib/guard';
import { ask, Btn, copy, Field, Sheet, Wait } from './kit';
import { Gate } from './Shell';

/** خانة الكود: تقبل أرقام عربية، وترسل وحدها أول ما تكمل */
function Code({ go, yes, busy, t = 'الكود، 6 أرقام' }: { go: (c: string) => Promise<boolean>; yes: string; busy: boolean; t?: string }) {
  const [v, setV] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const send = async (c: string): Promise<void> => {
    if (c.length !== 6 || busy) return;
    if (await go(c)) return;
    setV('');
    ref.current?.focus();
  };
  return (
    <form
      className="code"
      onSubmit={(e) => {
        e.preventDefault();
        void send(v);
      }}
    >
      <Field t={t}>
        <input
          ref={ref}
          dir="ltr"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          required
          maxLength={9}
          value={v}
          onChange={(e) => {
            const c = digits(e.target.value);
            setV(c);
            if (c.length === 6 && v.length < 6) void send(c);
          }}
        />
      </Field>
      <Btn type="submit" y busy={busy} disabled={v.length !== 6}>
        {yes}
      </Btn>
    </form>
  );
}

/** بعد كلمة السر */
export function Step() {
  const router = useRouter();
  const [lost, setLost] = useState(false);
  const [r, setR] = useState('');
  const [busy, run] = useAct();
  if (lost)
    return (
      <Gate>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await spare(r);
              router.replace('/me/');
              await enter();
              toast('دخلت. الخطوة الثانية انطفت، شغّلها على موبايلك الجديد من «حسابي»');
            });
          }}
        >
          <h1>ادخل برمز احتياط</h1>
          <p>واحد من الرموز اللي حفظتها يوم شغّلت الدخول بخطوتين. الرمز يدخّلك ويطفي الخطوة الثانية، حتى تشغّلها على موبايلك الجديد.</p>
          <Field t="رمز الاحتياط">
            <input dir="ltr" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" autoFocus required maxLength={16} placeholder="xxxxx-xxxxx" value={r} onChange={(e) => setR(e.target.value)} />
          </Field>
          <Btn type="submit" y busy={busy} disabled={r.replace(/[^a-z0-9]/gi, '').length !== 10}>
            ادخل
          </Btn>
          <small>الرموز هم ضاعت؟ خابر صاحب السوق، يفتحلك الحساب من صفحة الفريق.</small>
          <button type="button" className="tx" onClick={() => setLost(false)}>
            موبايلي يمي، ارجع للكود
          </button>
        </form>
      </Gate>
    );
  return (
    <Gate>
      <div className="two2">
        <h1>الخطوة الثانية</h1>
        <p>افتح تطبيق الرموز على موبايلك، واكتب الكود اللي يم اسم ZIRU MALL. يتغيّر كل 30 ثانية.</p>
        <Code
          yes="ادخل"
          busy={busy}
          go={(c) =>
            run(async () => {
              await step(c);
              await enter();
            })
          }
        />
        <div className="row">
          <button type="button" className="tx" onClick={() => setLost(true)}>
            موبايلي ضايع
          </button>
          <button type="button" className="tx" onClick={() => void leave()}>
            ادخل بحساب ثاني
          </button>
        </div>
      </div>
    </Gate>
  );
}
/** صاحب السوق ألزم الفريق، وهذا بعده ما شغّلها */
export const Must = () => (
  <Gate>
    <div className="two2">
      <h1>شغّل الدخول بخطوتين</h1>
      <p>لوحة المول بيها أرقام الزبائن وعناوينهم، فكل موظف يدخل بكلمة السر وبكود من موبايله. تنعمل مرة وحدة.</p>
      <Setup done={() => void enter()} />
      <button type="button" className="tx" onClick={() => void leave()}>
        ادخل بحساب ثاني
      </button>
    </div>
  </Gate>
);

/** التفعيل: باركود، كود، وبعدها رموز الاحتياط */
export function Setup({ done }: { done: () => void }) {
  const q = useLoad<Fresh & { n: number; d: string }>(async () => {
    const f = await begin();
    return { ...f, ...(await scan(f.uri)) };
  }, []);
  const [l, setL] = useState<string[] | null>(null);
  const [busy, run] = useAct();
  if (l) return <Codes l={l} done={done} />;
  return (
    <Wait q={q} rows={4}>
      {(f) => (
        <ol className="setup">
          <li>
            <b>تطبيق رموز على موبايلك</b>
            <p>Google Authenticator أو Microsoft Authenticator. وبالآيفون يكفي تطبيق «كلمات السر» الموجود بيه.</p>
          </li>
          <li>
            <b>ضيف حسابك للتطبيق</b>
            <p>من التطبيق اختار «مسح رمز» ووجّه الكاميرا على هذا.</p>
            <svg className="qr" viewBox={`-2 -2 ${f.n + 4} ${f.n + 4}`} role="img" aria-label="باركود التفعيل" shapeRendering="crispEdges">
              <path d={f.d} />
            </svg>
            <div className="row">
              <a className="btn ghost sm" href={f.uri}>
                التطبيق بنفس هذا الموبايل
              </a>
              <Btn className="ghost sm" i="dup" onClick={() => void run(() => copy(f.secret), 'انّسخ المفتاح')}>
                انسخ المفتاح
              </Btn>
            </div>
          </li>
          <li>
            <b>اكتب الكود اللي طلع</b>
            <Code yes="شغّل الدخول بخطوتين" busy={busy} go={(c) => run(async () => { setL(await finish(f.id, c)); hush(); })} />
          </li>
        </ol>
      )}
    </Wait>
  );
}
function Codes({ l, done }: { l: string[]; done: () => void }) {
  const [ok, setOk] = useState(false);
  const [, run] = useAct();
  const t = `رموز احتياط ZIRU MALL\nكل رمز يدخّلك مرة وحدة إذا ضاع موبايلك. لا ترسلها لأحد.\n\n${l.join('\n')}\n`;
  return (
    <section className="codes">
      <h3>رموز الاحتياط</h3>
      <p>إذا ضاع موبايلك، واحد من هذني يدخّلك. تطلع هسه بس، فاحفظها بمكان غير هذا الموبايل.</p>
      <ul dir="ltr">
        {l.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <div className="row">
        <Btn className="ghost sm" i="save" onClick={() => save('ziru-codes.txt', new Blob([t], { type: 'text/plain;charset=utf-8' }))}>
          نزّلها ملف
        </Btn>
        <Btn className="ghost sm" i="dup" onClick={() => void run(() => copy(t), 'انّسخت الرموز')}>
          انسخها
        </Btn>
      </div>
      <label className="tick">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
        حفظتها
      </label>
      <Btn y disabled={!ok} onClick={done}>
        خلص
      </Btn>
    </section>
  );
}

/* ---------- داخل «حسابي» ---------- */
function TwoStep({ g, again }: { g: Guard; again: () => void }) {
  const me = useMe();
  const [w, setW] = useState<'on' | 'off' | 'more' | null>(null);
  const [l, setL] = useState<string[] | null>(null);
  const [busy, run] = useAct();
  const shut = (): void => {
    setW(null);
    setL(null);
    again();
  };
  return (
    <section className="sec" id="two">
      <h3>الدخول بخطوتين</h3>
      {g.mfa ? (
        <>
          <p>
            شغّال{g.since ? ` من ${when(g.since)}` : ''}. {g.spares ? `باقي إلك ${cnt(g.spares, 'رمز احتياط واحد', 'رمزين احتياط', 'رموز احتياط', 'رمز احتياط')}.` : 'ما باقي إلك رموز احتياط، طلّع جديدة.'}
          </p>
          <div className="row">
            <Btn className="ghost sm" onClick={() => setW('more')}>
              رموز احتياط جديدة
            </Btn>
            <Btn className="ghost sm" onClick={() => setW('off')}>
              طفّيه
            </Btn>
          </div>
        </>
      ) : (
        <>
          <p>اللي يعرف كلمة سرك ما يكدر يدخل بلا موبايلك. كل ما تدخل من جديد، تكتب كود من تطبيق على موبايلك.</p>
          <Btn y onClick={() => setW('on')}>
            شغّله
          </Btn>
        </>
      )}
      {w === 'on' ? (
        <Sheet title="الدخول بخطوتين" onClose={shut}>
          <Setup done={() => { shut(); void enter(); toast('اشتغل الدخول بخطوتين. باقي أجهزتك تحتاج الكود هم'); }} />
        </Sheet>
      ) : null}
      {w === 'more' ? (
        <Sheet title="رموز احتياط جديدة" say={l ? undefined : 'القديمة توگف كلها.'} onClose={shut}>
          {l ? <Codes l={l} done={shut} /> : <Code yes="طلّعها" t="الكود من التطبيق" busy={busy} go={(c) => run(async () => setL(await more(c)))} />}
        </Sheet>
      ) : null}
      {w === 'off' ? (
        <Sheet title="تطفي الدخول بخطوتين؟" say={me.role === 'owner' ? 'يرجع حسابك بكلمة السر وحدها. إذا بدّلت موبايلك، طفّيه هنا وشغّله من جديد على الثاني.' : 'إذا بدّلت موبايلك، طفّيه هنا وشغّله من جديد على الثاني.'} onClose={shut}>
          <Code yes="طفّيه" t="الكود من التطبيق" busy={busy} go={(c) => run(async () => { await off(c); shut(); await enter(); }, 'انطفى الدخول بخطوتين')} />
        </Sheet>
      ) : null}
    </section>
  );
}
function Devices({ g, again }: { g: Guard; again: () => void }) {
  const [busy, run] = useAct();
  const kick = async (one: string | null, t: string, yes: string): Promise<void> => {
    if (await ask({ t, say: 'يطلع بنفس اللحظة، وإشعاراته توگف. يرجع يدخل بكلمة السر.', yes, bad: true }))
      void run(async () => {
        await rpc('kick', one ? { one } : {});
        again();
      }, one ? 'طلع الجهاز' : 'طلعت باقي الأجهزة');
  };
  return (
    <section className="sec">
      <header>
        <h3>الأجهزة الداخلة بحسابك</h3>
        {g.devices.length > 1 ? (
          <button type="button" className="tx" disabled={busy} onClick={() => void kick(null, 'تطلّع كل الأجهزة عدا هذا؟', 'طلّعها')}>
            طلّع الباقي
          </button>
        ) : null}
      </header>
      <ul className="devs">
        {g.devices.map((d) => (
          <li key={d.id}>
            <div>
              <b>{d.name}</b>
              <small>
                {d.me ? 'هذا الجهاز' : d.half ? 'كتب كلمة السر وما كتب الكود' : `آخر استعمال ${ago(new Date(d.seen).toISOString())}`}
                {d.ip ? <bdi dir="ltr">{d.ip}</bdi> : null}
              </small>
            </div>
            {d.me ? null : (
              <Btn className="ghost sm" busy={busy} onClick={() => void kick(d.id, `تطلّع ${d.name}؟`, 'طلّعه')}>
                طلّعه
              </Btn>
            )}
          </li>
        ))}
      </ul>
      <p className="mut">جهاز ما تعرفه؟ طلّعه وغيّر كلمة السر.</p>
    </section>
  );
}
export function Safe() {
  const q: Load<Guard> = useLoad(guard, []);
  /* من تنبيه «جهاز جديد» أو من قائمة الافتتاح */
  const first = useRef(true);
  useEffect(() => {
    if (!q.d || !first.current) return;
    first.current = false;
    if (location.hash === '#two') document.getElementById('two')?.scrollIntoView({ block: 'center' });
  }, [q.d]);
  return (
    <Wait q={q} rows={3}>
      {(g) => (
        <>
          <TwoStep g={g} again={q.again} />
          <Devices g={g} again={q.again} />
        </>
      )}
    </Wait>
  );
}
export const bareSay = (l: string[]): string => (l.length ? `بعده ما شغّله: ${l.slice(0, 6).join('، ')}${l.length > 6 ? ` و${fmt(l.length - 6)} غيرهم` : ''}` : 'كل الموظفين مشغّليه');
