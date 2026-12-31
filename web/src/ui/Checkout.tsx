'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { cnt, day, fmt, nItems, nShops, phone as readPhone, store } from '@/lib/base';
import { inSpace } from '@/lib/catalog';
import { isSector, SECTORS, sectorsOf, type SectorKey } from '@/lib/config';
import { addresses, addrLine, byShop, checkout, cleanAddr, FLOORS, lastCust, saveAccount, useMall } from '@/lib/engine';
import { AREAS } from './Auth';
import { Back, Empty, Price, Shot } from './bits';
import { Icon } from './Icon';
import { Cash, Ship } from './Trust';

const SLOT = [
  ['am', 'الصبح', '9 – 12'],
  ['pm', 'الظهر', '12 – 4'],
  ['ev', 'العصر', '4 – 8'],
] as const;
export const slotText = (d: number, s: string): string => (d ? `${day(d)}${s ? `، ${SLOT.find((x) => x[0] === s)?.[1] ?? ''}` : ''}` : 'بأقرب وقت');
const WHY: Record<string, string> = {
  price: 'المحل غيّر سعر مادة هسه. راجع سلتك وأرسل مرة ثانية.',
  stock: 'كمية مادة أكثر من الموجود بالمحل. راجع سلتك وأرسل مرة ثانية.',
  many: 'وصلت طلبات كثيرة من عندك. جرّب بعد ساعة.',
  stop: 'المول وقّف استلام الطلبات هسه. سلتك محفوظة، ارجع بعد شوية.',
  shop: 'المحل سد هسه. باقي سلتك محفوظة.',
};
type K = 'name' | 'phone' | 'area' | 'mark' | 'sec';

export function Checkout() {
  const { acct, cat, cfg, home, mode } = useMall();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [f, setF] = useState({ name: '', phone: '', area: '', mark: '', floor: FLOORS[0]!, day: 0, slot: '' as '' | 'am' | 'pm' | 'ev' });
  const [sec, setSec] = useState<SectorKey | ''>('');
  const [skip, setSkip] = useState(new Set<string>());
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [err, setErr] = useState<Partial<Record<K, string>>>({});
  const [fail, setFail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    const c = lastCust();
    const a = addresses()[0];
    setF((v) => ({ ...v, name: v.name || c.name, phone: v.phone || c.phone, area: v.area || (a?.area ?? ''), mark: v.mark || (a?.mark ?? ''), floor: a?.floor ?? v.floor }));
  }, [acct]);
  /* إذا جاي من صفحة قطاع، أو كل سلته من قطاع واحد، ينختار وحده */
  useEffect(() => {
    const was = store.get('zm_sector');
    if (isSector(was)) return setSec((v) => v || was);
    const only = new Set(
      byShop().flatMap((b) =>
        b.l
          .map((r) => sectorsOf(r.x, inSpace))
          .filter((x) => x.length === 1)
          .flat(),
      ),
    );
    if (only.size === 1) setSec((v) => v || [...only][0]!);
  }, [cat]);
  const g = byShop();
  if (!g.length && !sent && mode === 'wait' && home.spaces.length) return <p className="load">تنفتح السلة…</p>;
  if (!g.length && !sent) return <Empty title="سلتك فارغة" text="اختار بضاعتك أول، وارجع كمّل طلبك." />;
  const picked = g.filter((b) => !skip.has(b.shop.id));
  const sub = picked.reduce((a, b) => a + b.sub, 0);
  const fee = picked.reduce((a, b) => a + b.shop.fee, 0);
  const book = addresses();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + i + 1);
    return d.getTime();
  });

  const send = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const p = readPhone(f.phone);
    const bad: Partial<Record<K, string>> = {
      ...(f.name.trim().length < 2 && { name: 'اكتب اسمك' }),
      ...(!p && { phone: 'الرقم لازم 11 رقم ويبدي بـ07' }),
      ...(!f.area.trim() && { area: 'اكتب المنطقة' }),
      ...(f.mark.trim().length < 3 && { mark: 'اكتب نقطة دالة حتى يلكاك السائق' }),
      ...(!sec && { sec: 'اختار نوع المشروع' }),
    };
    setErr(bad);
    const first = Object.keys(bad)[0];
    if (first) {
      (form.current?.querySelector(`[name=${first}]`) as HTMLElement | null)?.focus();
      return;
    }
    setBusy(true);
    setFail('');
    const a = cleanAddr({ ...book.find((x) => x.area === f.area.trim()), area: f.area.trim(), mark: f.mark.trim(), floor: f.floor });
    const list = [a, ...book.filter((x) => x.area !== a.area || x.mark !== a.mark)].slice(0, 6);
    store.set('tsh_addrs', list);
    store.set('tsh_cust', { name: f.name.trim(), phone: p, addr: addrLine(a) });
    if (acct) saveAccount({ ...acct, name: acct.name || f.name.trim(), addrs: list }).catch(console.warn);
    const r = await checkout({ name: f.name.trim(), phone: p!, addr: addrLine(a), floor: f.floor, day: f.day, slot: f.day ? f.slot || 'am' : '' }, skip, notes, sec as SectorKey);
    setBusy(false);
    if (r.made.length) {
      setSent(true);
      store.set('tsh_last', { made: r.made, bad: r.bad });
      router.replace('/orders/?new=1');
    } else setFail(WHY[r.why] ?? 'ما انرسل. تأكد من الاتصال وجرّب مرة ثانية، سلتك محفوظة.');
  };
  const field = (k: Exclude<K, 'sec'>, label: string, extra: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className={k === 'mark' ? 'w2' : undefined}>
      {label}
      <input name={k} value={f[k]} aria-invalid={!!err[k] || undefined} aria-describedby={err[k] ? `e-${k}` : undefined} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} />
      {err[k] ? (
        <em id={`e-${k}`} role="alert">
          {err[k]}
        </em>
      ) : null}
    </label>
  );
  return (
    <form className="cart co" ref={form} onSubmit={(e) => void send(e)} noValidate>
      <Back />
      <h1>إتمام الطلب</h1>
      <div className="two">
        <div>
          {acct ? null : (
            <p className="und">
              <Link href="/account/">ادخل برقمك</Link> حتى بياناتك تتعبّى وحدها.
            </p>
          )}
          <section className="box">
            <h2>لوين نوصّل؟</h2>
            {book.length > 1 ? (
              <div className="chips" role="group" aria-label="عناوينك">
                {book.map((a) => (
                  <button type="button" key={a.area + a.mark} aria-pressed={a.area === f.area && a.mark === f.mark} onClick={() => setF({ ...f, area: a.area, mark: a.mark, floor: a.floor })}>
                    {a.n}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="fields">
              {field('name', 'الاسم', { autoComplete: 'name', maxLength: 60 })}
              {field('phone', 'الموبايل', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', dir: 'ltr', maxLength: 20, placeholder: '0770 000 0000' })}
              {field('area', 'المنطقة', { list: 'areas2', autoComplete: 'address-level2', maxLength: 40 })}
              <datalist id="areas2">
                {AREAS.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
              <label>
                الطابق
                <select value={f.floor} onChange={(e) => setF({ ...f, floor: e.target.value })}>
                  {FLOORS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              {field('mark', 'أقرب نقطة دالة', { autoComplete: 'street-address', maxLength: 120, placeholder: 'قرب جامع، صيدلية، مدرسة' })}
            </div>
          </section>
          <section className="box">
            <h2>شنو نوع المشروع؟</h2>
            <div className="days" role="group" aria-label="نوع المشروع" aria-describedby={err.sec ? 'e-sec' : undefined}>
              {SECTORS.map((s, i) => (
                <button
                  type="button"
                  key={s.k}
                  name={i ? undefined : 'sec'}
                  aria-pressed={sec === s.k}
                  onClick={() => {
                    setSec(s.k);
                    store.set('zm_sector', s.k);
                    setErr({ ...err, sec: undefined });
                  }}
                >
                  {cfg.sectors[s.k].n}
                </button>
              ))}
            </div>
            {err.sec ? (
              <p className="warn" id="e-sec" role="alert">
                {err.sec}
              </p>
            ) : sec ? (
              <p className="note">{cfg.sectors[sec].t}</p>
            ) : null}
          </section>
          <section className="box">
            <h2>شوكت يناسبك؟</h2>
            <div className="days" role="group" aria-label="اليوم">
              <button type="button" aria-pressed={!f.day} onClick={() => setF({ ...f, day: 0, slot: '' })}>
                بأقرب وقت
              </button>
              {days.map((d, i) => (
                <button type="button" key={d} aria-pressed={f.day === d} onClick={() => setF({ ...f, day: d, slot: f.slot || 'am' })}>
                  {i ? day(d) : 'باچر'}
                </button>
              ))}
            </div>
            {f.day ? (
              <div className="days" role="group" aria-label="الوقت">
                {SLOT.map(([k, t, h]) => (
                  <button type="button" key={k} aria-pressed={f.slot === k} onClick={() => setF({ ...f, slot: k })}>
                    {t} <bdi dir="ltr">{h}</bdi>
                  </button>
                ))}
              </div>
            ) : null}
            <p className="note">كل محل يأكدلك الموعد باتصال.</p>
          </section>
          <section className="box">
            <h2>{g.length > 1 ? `طلبك ${cnt(g.length, 'شحنة وحدة', 'شحنتين', 'شحنات', 'شحنة')}، من كل محل وحدة` : 'طلبك'}</h2>
            {g.map((b) => (
              <article key={b.shop.id} className="split" data-off={skip.has(b.shop.id) || undefined}>
                <header>
                  <b>{b.shop.name}</b>
                  {b.shop.sample ? <small>محل نموذج</small> : null}
                  <span>{fmt(b.sub + b.shop.fee)}</span>
                </header>
                <div className="spics" aria-hidden="true">
                  {b.l.slice(0, 6).map(({ x }) => (
                    <Shot key={x.id} x={x} sizes="64px" />
                  ))}
                </div>
                <p>
                  {nItems(b.l.length)} بـ{fmt(b.sub)}
                </p>
                <Ship s={b.shop} sub={b.sub} />
                <label>
                  ملاحظة للمحل، اختياري
                  <input maxLength={200} value={notes[b.shop.id] ?? ''} onChange={(e) => setNotes({ ...notes, [b.shop.id]: e.target.value })} />
                </label>
                {g.length > 1 ? (
                  <label className="chk">
                    <input
                      type="checkbox"
                      checked={skip.has(b.shop.id)}
                      onChange={() => {
                        const s = new Set(skip);
                        if (!s.delete(b.shop.id)) s.add(b.shop.id);
                        setSkip(s);
                      }}
                    />
                    خلي هذا المحل لبعدين
                  </label>
                ) : null}
              </article>
            ))}
          </section>
        </div>
        <aside className="sum">
          <h2>المجموع</h2>
          <dl>
            <div>
              <dt>{nItems(picked.reduce((a, b) => a + b.l.length, 0))}</dt>
              <dd>{fmt(sub)}</dd>
            </div>
            <div>
              <dt>توصيل {nShops(picked.length)}</dt>
              <dd>{fee ? fmt(fee) : 'مجاني'}</dd>
            </div>
          </dl>
          {picked.length > 1 ? <Cash g={picked} /> : null}
          {picked.some((b) => b.shop.sample) ? <p className="note">المحل النموذج للعرض: طلبه يوصل لإدارة المول للتجربة، وما تنرسل بضاعة.</p> : null}
          {fail ? (
            <p className="warn" role="alert">
              {fail}
            </p>
          ) : null}
          <div className="payup">
            <p className="tot">
              <Price n={sub + fee} />
            </p>
            <button className="btn y wide" disabled={busy || !picked.length || cfg.stop.on}>
              {cfg.stop.on ? 'الطلبات متوقفة هسه' : busy ? 'يرسل…' : 'أرسل الطلب'}
            </button>
          </div>
          <p className="paid">
            <Icon n="cash" />
            الدفع نقداً لكل سائق عند الاستلام. ماكو أي مبلغ تدفعه هسه.
          </p>
        </aside>
      </div>
    </form>
  );
}
