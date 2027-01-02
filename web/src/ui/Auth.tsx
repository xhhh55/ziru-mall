'use client';
// الدخول وإنشاء الحساب: رقم وكود، بلا كلمة سر
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { digits, phone as readPhone, showPhone } from '@/lib/base';
import { cleanAddr, localAccount, mall, okMail, passGate, saveAccount, sendCode, sms, verifyCode } from '@/lib/engine';
import type { Account } from '@/lib/types';
import { Icon } from './Icon';

export const AREAS =
  'الكرادة،المنصور،زيونة،الجادرية،اليرموك،الأعظمية،الكاظمية،الدورة،السيدية،البنوك،الشعب،حي الجامعة،العامرية،الغزالية،بغداد الجديدة،الزعفرانية،البياع،الحارثية،القادسية،شارع فلسطين،مدينة الصدر،الحرية،الشعلة،أبو غريب،التاجي'.split(
    '،',
  );
const MSG: Record<string, string> = {
  phone: 'الرقم لازم 11 رقم ويبدي بـ07',
  wait: 'انتظر دقيقة قبل ما تطلب كود ثاني',
  many: 'طلبت أكواد كثيرة. جرّب بعد ساعة',
  send: 'ما انرسل الكود. جرّب مرة ثانية',
  code: 'الكود غلط',
  expired: 'الكود انتهى. اطلب واحد جديد',
};
const msg = (e: unknown): string => MSG[(e as { code?: string }).code ?? ''] ?? 'ما صار، تأكد من الاتصال وجرّب مرة ثانية';
const blank = (phone: string): Account => ({ phone, ok: false, name: '', email: '', phone2: '', kind: '', addrs: [], rest: {} });

type Tab = 'in' | 'new';
export function Auth({ done, guest }: { done: () => void; guest?: boolean }) {
  const [tab, setTab] = useState<Tab>('in');
  const [step, setStep] = useState<'form' | 'code'>('form');
  const [f, setF] = useState({ name: '', phone: '', area: '', email: '' });
  const [code, setCode] = useState('');
  const [err, setErr] = useState<{ k: string; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(0);
  const smsOn = useRef<boolean | null>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const bad = (k: string, t: string): void => {
    setErr({ k, t });
    setBusy(false);
    (form.current?.elements.namedItem(k) as HTMLInputElement | null)?.focus();
  };
  const finish = async (a: Account): Promise<void> => {
    if (tab === 'new' || !a.name) {
      const addrs = f.area && !a.addrs.length ? [cleanAddr({ area: f.area, n: 'البيت' })] : a.addrs;
      await saveAccount({ ...a, name: f.name.trim() || a.name, email: f.email.trim() || a.email, addrs });
    } else await saveAccount(a);
    done();
  };
  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (busy) return;
    setErr(null);
    const p = readPhone(f.phone);
    if (tab === 'new' && f.name.trim().length < 2) return bad('name', 'اكتب اسمك');
    if (!p) return bad('phone', MSG.phone!);
    if (tab === 'new' && f.email && !okMail(f.email.trim())) return bad('email', 'الإيميل ناقص');
    setBusy(true);
    try {
      smsOn.current ??= await sms();
      if (smsOn.current) {
        await sendCode(p);
        setLeft(60);
        setStep('code');
        setBusy(false);
        return;
      }
      /* إرسال الأكواد بعده ما مفعّل: الحساب يبقى على هذا الجهاز، بلا ادعاء إن الرقم مأكد */
      const mine = localAccount();
      if (tab === 'in' && mine?.phone !== p) return bad('phone', 'ما لكينا حساب بهذا الرقم على هذا الجهاز. سوّي حساب جديد');
      await finish(tab === 'in' && mine ? mine : blank(p));
    } catch (x) {
      if ((x as { code?: string }).code === 'wait') setStep('code');
      bad('phone', msg(x));
    }
    setBusy(false);
  };
  const check = async (v: string): Promise<void> => {
    setCode(v);
    setErr(null);
    if (v.length !== 6 || busy) return;
    setBusy(true);
    try {
      await finish(await verifyCode(readPhone(f.phone)!, v));
    } catch (x) {
      setCode('');
      bad('code', msg(x));
    }
    setBusy(false);
  };
  const field = (k: keyof typeof f, label: string, extra: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label>
      {label}
      <input name={k} value={f[k]} aria-invalid={err?.k === k || undefined} aria-describedby={err?.k === k ? `e-${k}` : undefined} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} />
      {err?.k === k ? (
        <em id={`e-${k}`} role="alert">
          {err.t}
        </em>
      ) : null}
    </label>
  );

  if (step === 'code')
    return (
      <form className="auth" ref={form} onSubmit={(e) => e.preventDefault()} noValidate>
        <h2>اكتب الكود</h2>
        <p>
          انرسل على <bdi dir="ltr">{showPhone(readPhone(f.phone) ?? '')}</bdi>
        </p>
        <label>
          الكود
          <input
            className="otp"
            name="code"
            dir="ltr"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            value={code}
            disabled={busy}
            aria-invalid={err?.k === 'code' || undefined}
            onChange={(e) => void check(digits(e.target.value).slice(0, 6))}
          />
          {err ? <em role="alert">{err.t}</em> : null}
        </label>
        <div className="arow">
          <button
            type="button"
            className="lnk"
            disabled={left > 0}
            onClick={() => {
              setLeft(60);
              sendCode(readPhone(f.phone)!).catch((x: unknown) => bad('code', msg(x)));
            }}
          >
            {left > 0 ? `كود جديد بعد ${left} ثانية` : 'أرسل كود جديد'}
          </button>
          <button type="button" className="lnk" onClick={() => setStep('form')}>
            غيّر الرقم
          </button>
        </div>
      </form>
    );
  return (
    <form className="auth" ref={form} onSubmit={(e) => void submit(e)} noValidate>
      <div className="tabs" role="tablist" aria-label="الدخول">
        {(
          [
            ['in', 'تسجيل دخول'],
            ['new', 'إنشاء حساب'],
          ] as [Tab, string][]
        ).map(([k, t]) => (
          <button
            type="button"
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => {
              setTab(k);
              setErr(null);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 'new' ? field('name', 'الاسم الكامل', { autoComplete: 'name', maxLength: 60 }) : null}
      {field('phone', 'رقم الموبايل', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', dir: 'ltr', maxLength: 20, placeholder: '0770 000 0000' })}
      {tab === 'new' ? (
        <>
          {field('area', 'المنطقة، اختياري', { list: 'areas', autoComplete: 'address-level2', maxLength: 40 })}
          <datalist id="areas">
            {AREAS.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
          {field('email', 'الإيميل، اختياري', { type: 'email', dir: 'ltr', autoComplete: 'email', maxLength: 80 })}
        </>
      ) : null}
      <button className="btn y wide" disabled={busy}>
        {busy ? 'لحظة…' : tab === 'in' ? 'ادخل' : 'سوّي الحساب'}
      </button>
      <p className="note">
        <Icon n="lockx" />
        بلا كلمة سر. بياناتك توصل بس للمحل اللي تطلب منه.
      </p>
      <p className="note agree">
        بالدخول توافق على <Link href="/legal/terms/">الشروط</Link> و<Link href="/legal/privacy/">سياسة الخصوصية</Link>.
      </p>
      {guest ? (
        <button
          type="button"
          className="lnk"
          onClick={() => {
            passGate();
            done();
          }}
        >
          ادخل كزائر
        </button>
      ) : null}
    </form>
  );
}
export const signedIn = (): boolean => !!mall().acct?.name;
