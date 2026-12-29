'use client';
// الدعم: الزبون يراسل الإدارة ويتابع الرد من نفس المكان، بحساب أو بلا حساب
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { phone as readPhone, showPhone, when } from '@/lib/base';
import { lastCust, loadTickets, openTicket, sayTicket, toast, useMall } from '@/lib/engine';
import { poll } from '@/lib/poll';
import type { Ticket, Topic } from '@/lib/types';
import { Icon } from './Icon';

const TOPICS: [Topic, string][] = [
  ['order', 'طلبي'],
  ['deliver', 'التوصيل'],
  ['product', 'منتج'],
  ['pay', 'الدفع'],
  ['shop', 'محل'],
  ['other', 'شي ثاني'],
];
const ST: Record<Ticket['status'], string> = { open: 'وصلت الإدارة', wait: 'ردينا عليك', done: 'انتهت' };
const WHY: Record<string, string> = {
  many: 'وصلتنا رسائل كثيرة من عندك. جرّب بعد شوية.',
  phone: 'الرقم لازم 11 رقم ويبدي بـ07',
  name: 'اكتب اسمك',
  body: 'اكتب رسالتك',
};
const why = (e: unknown): string => WHY[(e as { code?: string }).code ?? ''] ?? 'ما انرسلت. تأكد من الاتصال وجرّب مرة ثانية.';

/** أرقام المول وحساباته، اللي تحطها الإدارة بس */
export function Contacts() {
  const c = useMall().cfg.contact;
  const l: [string, string, string][] = [
    ...(c.phone ? ([[`tel:${c.phone}`, 'اتصال', showPhone(c.phone)]] as [string, string, string][]) : []),
    ...(c.wa ? ([[`https://wa.me/964${c.wa.slice(1)}`, 'واتساب', showPhone(c.wa)]] as [string, string, string][]) : []),
    ...(c.mail ? ([[`mailto:${c.mail}`, 'إيميل', c.mail]] as [string, string, string][]) : []),
    ...(c.insta ? ([[`https://instagram.com/${c.insta}`, 'انستغرام', c.insta]] as [string, string, string][]) : []),
    ...(c.fb ? ([[`https://facebook.com/${c.fb}`, 'فيسبوك', c.fb]] as [string, string, string][]) : []),
    ...(c.tiktok ? ([[`https://tiktok.com/@${c.tiktok}`, 'تيك توك', c.tiktok]] as [string, string, string][]) : []),
  ];
  if (!l.length && !c.addr && !c.hours) return null;
  return (
    <aside className="sum ways">
      <h2>تواصل مباشر</h2>
      <ul>
        {l.map(([h, t, v]) => (
          <li key={h}>
            <a href={h} {...(h.startsWith('https') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
              <small>{t}</small>
              <bdi dir="ltr">{v}</bdi>
            </a>
          </li>
        ))}
      </ul>
      {c.hours ? <p>الدوام: {c.hours}</p> : null}
      {c.addr ? <p>{c.addr}</p> : null}
    </aside>
  );
}

function Thread({ t }: { t: Ticket }) {
  const [txt, setTxt] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLLIElement>(null);
  const send = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (!txt.trim()) return;
    setBusy(true);
    await sayTicket(t.id, txt.trim()).then(
      () => {
        setTxt('');
        end.current?.scrollIntoView({ block: 'nearest' });
      },
      (x: unknown) => toast(why(x)),
    );
    setBusy(false);
  };
  return (
    <article className="thread" data-s={t.status}>
      <header>
        <h3>{TOPICS.find(([k]) => k === t.topic)?.[1]}</h3>
        {t.order ? (
          <p>
            طلب <bdi dir="ltr">{t.order}</bdi>
          </p>
        ) : null}
        <small>{ST[t.status]}</small>
      </header>
      <ol aria-live="polite">
        {t.msgs.map((m, i) => (
          <li key={m.id} data-us={m.us || undefined} ref={i === t.msgs.length - 1 ? end : undefined}>
            <p>{m.b}</p>
            <small>
              {m.us ? 'الإدارة' : 'إنت'}، {when(m.t)}
            </small>
          </li>
        ))}
      </ol>
      <form onSubmit={(e) => void send(e)}>
        <label>
          <span className="vh">ردك</span>
          <textarea rows={2} maxLength={1000} value={txt} placeholder={t.status === 'done' ? 'تفتحها من جديد إذا كتبت' : 'اكتب ردك'} onChange={(e) => setTxt(e.target.value)} />
        </label>
        <button className="btn k" disabled={busy || !txt.trim()}>
          أرسل
        </button>
      </form>
    </article>
  );
}

export function Support() {
  const { tickets, my, orders, acct } = useMall();
  const from = useSearchParams().get('o') ?? '';
  const [f, setF] = useState({ topic: (from ? 'order' : '') as Topic | '', name: '', phone: '', order: from, body: '' });
  const [err, setErr] = useState<{ k: string; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const c = lastCust();
    setF((v) => ({ ...v, name: v.name || c.name, phone: v.phone || c.phone }));
  }, [acct]);
  /* الرد يطلع وحده والصفحة مفتوحة */
  useEffect(() => poll(loadTickets, 12_000), []);
  const mine = my.map((i) => orders[i]).filter((o) => o && !o.local);
  const send = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const p = readPhone(f.phone);
    const bad = !f.topic ? 'topic' : f.name.trim().length < 2 ? 'name' : !p ? 'phone' : f.body.trim().length < 5 ? 'body' : '';
    if (bad) {
      setErr({ k: bad, t: bad === 'topic' ? 'اختار عن شنو رسالتك' : WHY[bad]! });
      (form.current?.querySelector(`[name=${bad}]`) as HTMLElement | null)?.focus();
      return;
    }
    setErr(null);
    setBusy(true);
    await openTicket({ topic: f.topic as Topic, name: f.name.trim(), phone: p!, order: f.topic === 'order' || f.topic === 'deliver' ? f.order : '', body: f.body.trim() }).then(
      () => {
        setF({ ...f, topic: '', order: '', body: '' });
        setDone(true);
      },
      (x: unknown) => setErr({ k: 'send', t: why(x) }),
    );
    setBusy(false);
  };
  const say = (k: string) =>
    err?.k === k ? (
      <em id={`se-${k}`} role="alert">
        {err.t}
      </em>
    ) : null;
  return (
    <div className="cart help">
      <header className="chead">
        <h1>الدعم</h1>
        <p>اكتب رسالتك وإدارة المول ترد عليك هنا بنفس الصفحة.</p>
      </header>
      <div className="two">
        <div>
          {done ? (
            <p className="okay" role="status">
              <Icon n="ok" />
              وصلت رسالتك. الرد يطلع هنا، ارجع لهذي الصفحة بأي وقت.
            </p>
          ) : null}
          {tickets.length ? (
            <section className="threads" aria-label="رسائلك">
              {tickets.map((t) => (
                <Thread key={t.id} t={t} />
              ))}
            </section>
          ) : null}
          <form ref={form} className="box" onSubmit={(e) => void send(e)} noValidate>
            <h2>{tickets.length ? 'رسالة جديدة' : 'عن شنو؟'}</h2>
            <div className="days" role="group" aria-label="عن شنو رسالتك">
              {TOPICS.map(([k, t], i) => (
                <button type="button" key={k} name={i ? undefined : 'topic'} aria-pressed={f.topic === k} onClick={() => setF({ ...f, topic: k })}>
                  {t}
                </button>
              ))}
            </div>
            {say('topic') ? <label className="only">{say('topic')}</label> : null}
            <div className="fields">
              {(f.topic === 'order' || f.topic === 'deliver') && mine.length ? (
                <label className="w2">
                  أي طلب؟
                  <select value={f.order} onChange={(e) => setF({ ...f, order: e.target.value })}>
                    <option value="">مو عن طلب محدد</option>
                    {mine.map((o) => (
                      <option key={o!.id} value={o!.id}>
                        {o!.shopName}، {o!.id}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label>
                الاسم
                <input name="name" autoComplete="name" maxLength={60} value={f.name} aria-invalid={err?.k === 'name' || undefined} onChange={(e) => setF({ ...f, name: e.target.value })} />
                {say('name')}
              </label>
              <label>
                الموبايل
                <input
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  dir="ltr"
                  maxLength={20}
                  placeholder="0770 000 0000"
                  value={f.phone}
                  aria-invalid={err?.k === 'phone' || undefined}
                  onChange={(e) => setF({ ...f, phone: e.target.value })}
                />
                {say('phone')}
              </label>
              <label className="w2">
                رسالتك
                <textarea name="body" rows={4} maxLength={1000} value={f.body} aria-invalid={err?.k === 'body' || undefined} onChange={(e) => setF({ ...f, body: e.target.value })} />
                {say('body')}
              </label>
            </div>
            {err?.k === 'send' ? (
              <p className="warn" role="alert">
                {err.t}
              </p>
            ) : null}
            <button className="btn y big" disabled={busy}>
              {busy ? 'يرسل…' : 'أرسل الرسالة'}
            </button>
          </form>
        </div>
        <Contacts />
      </div>
    </div>
  );
}
