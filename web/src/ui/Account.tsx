'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { showPhone, when } from '@/lib/base';
import { hrefOf } from '@/lib/config';
import { cleanAddr, deleteAccount, FLOORS, okMail, readNotes, saveAccount, signOut, toast, useMall } from '@/lib/engine';
import type { Account, Offer } from '@/lib/types';
import { GOVS } from '@/lib/zone';
import { AREAS, Auth } from './Auth';
import { Grid, Sheet } from './bits';
import { Icon } from './Icon';
import { Mark, Word } from './Logo';
import { News } from './Ping';
import { Backdrop } from './Stores';

function Details({ a }: { a: Account }) {
  const [f, setF] = useState(a);
  const [bad, setBad] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setF(a), [a]);
  const save = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (f.name.trim().length < 2) return setBad('اكتب اسمك');
    if (f.email && !okMail(f.email)) return setBad('الإيميل ناقص');
    setBad('');
    setBusy(true);
    await saveAccount({ ...f, name: f.name.trim(), addrs: f.addrs.filter((x) => x.area.trim()) }).then(
      () => toast('انحفظت بياناتك'),
      () => setBad('ما انحفظت، تأكد من الاتصال'),
    );
    setBusy(false);
  };
  /* تغيّر المكان؟ الدبوس القديم ما يبقى عليه */
  const addr = (i: number, k: 'n' | 'gov' | 'area' | 'mark' | 'floor', v: string): void =>
    setF({ ...f, addrs: f.addrs.map((x, j) => (j === i ? { ...x, [k]: v, ...(k === 'n' || k === 'floor' ? {} : { geo: undefined }) } : x)) });
  return (
    <form className="box" onSubmit={(e) => void save(e)} noValidate>
      <h2>بياناتي</h2>
      <div className="fields">
        <label>
          الاسم
          <input value={f.name} maxLength={60} autoComplete="name" onChange={(e) => setF({ ...f, name: e.target.value })} />
        </label>
        <label>
          الإيميل، اختياري
          <input type="email" dir="ltr" value={f.email} maxLength={80} autoComplete="email" onChange={(e) => setF({ ...f, email: e.target.value })} />
        </label>
      </div>
      <h3>عناويني</h3>
      {f.addrs.map((x, i) => (
        <fieldset key={i} className="fields adr">
          <legend className="vh">عنوان {i + 1}</legend>
          <label>
            اسمه
            <input value={x.n} maxLength={20} placeholder="البيت، المحل" onChange={(e) => addr(i, 'n', e.target.value)} />
          </label>
          <label>
            المحافظة
            <select value={x.gov} onChange={(e) => addr(i, 'gov', e.target.value)}>
              {GOVS.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            المنطقة
            <input list="areas3" value={x.area} maxLength={40} onChange={(e) => addr(i, 'area', e.target.value)} />
          </label>
          <label>
            نقطة دالة
            <input value={x.mark} maxLength={120} onChange={(e) => addr(i, 'mark', e.target.value)} />
          </label>
          <label>
            الطابق
            <select value={x.floor} onChange={(e) => addr(i, 'floor', e.target.value)}>
              {FLOORS.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <button type="button" className="lnk" onClick={() => setF({ ...f, addrs: f.addrs.filter((_, j) => j !== i) })}>
            شيل هذا العنوان
          </button>
        </fieldset>
      ))}
      <datalist id="areas3">
        {AREAS.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      <div className="prow">
        {f.addrs.length < 6 ? (
          <button type="button" className="btn k" onClick={() => setF({ ...f, addrs: [...f.addrs, cleanAddr({ n: 'البيت' })] })}>
            <Icon n="plus" />
            عنوان جديد
          </button>
        ) : null}
        <button className="btn y" disabled={busy}>
          احفظ
        </button>
      </div>
      {bad ? (
        <p className="warn" role="alert">
          {bad}
        </p>
      ) : null}
    </form>
  );
}

export function Me() {
  const { acct, fav, cat, notes } = useMall();
  const router = useRouter();
  const t = useSearchParams().get('t');
  const [ask, setAsk] = useState(false);
  const saved = [...fav].map((id) => cat.byId.get(id)).filter((x): x is Offer => !!x);
  useEffect(() => {
    if (t === 'notes') readNotes().catch(console.warn);
  }, [t]);
  const tabs = (
    <div className="line" role="group" aria-label="حسابي">
      <Link href="/account/" aria-current={!t || undefined}>
        بياناتي
      </Link>
      <Link href="/orders/">طلباتي</Link>
      <Link href="/account/?t=saved" aria-current={t === 'saved' || undefined}>
        محفوظاتي
      </Link>
      {acct?.ok ? (
        <Link href="/account/?t=notes" aria-current={t === 'notes' || undefined}>
          إشعاراتي
        </Link>
      ) : null}
    </div>
  );
  if (t === 'saved')
    return (
      <div className="cart">
        <h1>محفوظاتي</h1>
        {tabs}
        {saved.length ? <Grid l={saved} /> : <p className="note">اضغط علامة الحفظ على أي مادة، وتلكاها هنا.</p>}
      </div>
    );
  if (!acct)
    return (
      <div className="login">
        <h1 className="vh">الدخول وإنشاء حساب</h1>
        <Backdrop />
        <div className="desk1">
          <header>
            <Mark />
            <Word />
          </header>
          <Auth done={() => router.push('/home/')} />
        </div>
      </div>
    );
  return (
    <div className="cart">
      <h1>{acct.name || 'حسابي'}</h1>
      <p className="und">
        <bdi dir="ltr">{showPhone(acct.phone)}</bdi>
        {acct.ok ? null : '، الحساب محفوظ على هذا الجهاز بس'}
      </p>
      {tabs}
      {t === 'notes' ? (
        <ul className="notes">
          {notes.length ? (
            notes.map((n) => (
              <li key={n.id}>
                <b>{n.title}</b>
                <p>{n.body}</p>
                <small>
                  {when(n.created_at)}
                  {n.kind === 'news' && hrefOf(n.ref) ? (
                    <Link className="lnk" href={hrefOf(n.ref)!}>
                      شوف العرض
                    </Link>
                  ) : null}
                </small>
              </li>
            ))
          ) : (
            <li>ما عندك إشعارات.</li>
          )}
        </ul>
      ) : (
        <>
          <Details a={acct} />
          <News />
          <div className="prow">
            <button type="button" className="btn k" onClick={() => void signOut().then(() => location.assign(`${process.env.NEXT_PUBLIC_BASE}/`))}>
              <Icon n="out" />
              اطلع من الحساب
            </button>
            {acct.ok ? (
              <button type="button" className="lnk" onClick={() => setAsk(true)}>
                احذف حسابي
              </button>
            ) : null}
          </div>
        </>
      )}
      {ask ? (
        <Sheet title="تحذف حسابك؟" close={() => setAsk(false)}>
          <p>ينحذف اسمك وعناوينك ومحفوظاتك وتصاميمك، وما ترجع. الطلبات اللي أرسلتها تبقى سجل عند المحل.</p>
          <Link className="lnk" href="/legal/delete/">
            شنو ينحذف وشنو يبقى
          </Link>
          <button
            type="button"
            className="btn y wide"
            onClick={() =>
              void deleteAccount().then(
                () => location.assign(`${process.env.NEXT_PUBLIC_BASE}/`),
                () => toast('ما انحذف، جرّب مرة ثانية'),
              )
            }
          >
            احذف الحساب
          </button>
        </Sheet>
      ) : null}
    </div>
  );
}
