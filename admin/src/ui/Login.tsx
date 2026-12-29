'use client';
import { useState } from 'react';
import { accounts, db, Oops } from '~/lib/db';
import { enter, useAct } from '~/lib/app';
import { Btn, Field } from './kit';
import { Gate } from './Shell';

export function Secret({ v, set, fresh, t = 'كلمة السر' }: { v: string; set: (v: string) => void; fresh?: boolean; t?: string }) {
  const [see, setSee] = useState(false);
  return (
    <Field t={t} say={fresh ? '8 أحرف على الأقل' : undefined}>
      <span className="sec">
        <input type={see ? 'text' : 'password'} dir="ltr" autoComplete={fresh ? 'new-password' : 'current-password'} required minLength={fresh ? 8 : 1} maxLength={72} value={v} onChange={(e) => set(e.target.value)} />
        <button type="button" onClick={() => setSee(!see)} aria-pressed={see}>
          {see ? 'اخفيها' : 'شوفها'}
        </button>
      </span>
    </Field>
  );
}

export async function login(email: string, password: string): Promise<void> {
  const { error } = await db().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) {
    if (error.code === 'user_banned') throw new Oops('هذا الحساب موقوف. خابر صاحب السوق');
    if (error.status === 429) throw new Oops('محاولات هواي. انتظر دقيقة وجرّب');
    if (error.status && error.status < 500) throw new Oops('الإيميل أو كلمة السر مو صح');
    throw error;
  }
}
export function Login() {
  const [e, setE] = useState('');
  const [p, setP] = useState('');
  const [busy, run] = useAct();
  return (
    <Gate>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          void run(async () => {
            await login(e, p);
            await enter();
          });
        }}
      >
        <h1>أهلاً، ادخل لحسابك</h1>
        <p>صاحب السوق، الفريق، المحلات، والسواق: كلهم من هنا، وكل واحد تطلعله لوحته.</p>
        <Field t="الإيميل">
          <input type="email" dir="ltr" autoComplete="username" required maxLength={80} value={e} onChange={(x) => setE(x.target.value)} />
        </Field>
        <Secret v={p} set={setP} />
        <Btn type="submit" y busy={busy}>
          {busy ? 'يدخل' : 'ادخل'}
        </Btn>
        <small>نسيت كلمة السر؟ صاحب السوق يطلعلك وحدة جديدة من صفحة الفريق أو المحل.</small>
      </form>
    </Gate>
  );
}
/** صاحب السوق: أول مرة يفتح حسابه، أو نسى كلمة السر. الرابط يشتغل مرة وحدة */
export function Claim({ code, done }: { code: string; done: () => void }) {
  const [e, setE] = useState('');
  const [p, setP] = useState('');
  const [busy, run] = useAct();
  const again = code.startsWith('reset-');
  return (
    <Gate>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          void run(async () => {
            await accounts({ do: 'claim', code, email: e, password: p });
            await login(e, p);
            await enter();
            done();
          });
        }}
      >
        <h1>{again ? 'كلمة سر جديدة' : 'افتح حساب صاحب السوق'}</h1>
        <p>{again ? 'هذا الرابط يشتغل مرة وحدة. اكتب إيميل حسابك، واختار كلمة سر تعرفها بس إنت.' : 'هذا الرابط يشتغل مرة وحدة. اختار إيميلك وكلمة سر تعرفها بس إنت.'}</p>
        <Field t="الإيميل">
          <input type="email" dir="ltr" autoComplete="username" required maxLength={80} value={e} onChange={(x) => setE(x.target.value)} />
        </Field>
        <Secret v={p} set={setP} fresh />
        <Btn type="submit" y busy={busy}>
          {again ? 'احفظها وادخل' : 'افتح الحساب'}
        </Btn>
        <button type="button" className="tx" onClick={done}>
          {again ? 'تذكرتها، أريد أدخل' : 'عندي حساب، أريد أدخل'}
        </button>
      </form>
    </Gate>
  );
}
