'use client';
// تسعيرة المشروع: الزبون يكتبه مرة، المحلات ترسل أسعارها، ويختار لكل مادة محلها
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { cnt, day, fmt, latin, nItems, nShops, phone as readPhone, qty, store, when } from '@/lib/base';
import { SPACES, thumb } from '@/lib/catalog';
import { SECTORS, type SectorKey } from '@/lib/config';
import { addresses, addrLine, ask, askQuote, byShop, cleanAddr, closeQuote, FLOORS, lastCust, loadQuotes, quotePhotos, takeOffers, toast, useMall } from '@/lib/engine';
import { find } from '@/lib/find';
import { hasKit, kit, span } from '@/lib/kits';
import { cheapest, choose, draft, DUES, lowOf, MAX_LINES, MAX_PICS, openOffers, split, sumOf, titleOf, UNITS, type Draft, type Pick_, type QLine, type QOffer, type Quote } from '@/lib/quotes';
import type { SpaceKey } from '@/lib/types';
import { AREAS } from './Auth';
import { Back, Empty, Price, Sheet } from './bits';
import { Icon } from './Icon';
import { Ping } from './Ping';

const nOffers = (n: number): string => cnt(n, 'عرض واحد', 'عرضين', 'عروض', 'عرض');
const WHY: Record<string, string> = {
  many: 'طلبت تسعيرات كثيرة اليوم. جرّب باچر.',
  stop: 'المول وقّف استلام الطلبات هسه. اللي كتبته محفوظ بجهازك.',
  pics: 'صورة ما انقرت. شيلها وجرّب مرة ثانية.',
  phone: 'الرقم لازم 11 رقم ويبدي بـ07',
  late: 'هاي التسعيرة انسدت أو خلص وقتها.',
  gone: 'محل سحب عرضه هسه. راجع العروض.',
  old: 'عرض خلصت مدته هسه. راجع العروض.',
  price: 'محل غيّر عرضه هسه. راجع السعر الجديد.',
};
const why = (e: unknown): string => WHY[(e as { code?: string }).code ?? ''] ?? 'ما انرسلت. تأكد من الاتصال وجرّب مرة ثانية، واللي كتبته محفوظ.';

/** صورة الموبايل تنزل لحجم خفيف قبل ما تنرسل، وبهالطريقة موقع البيت المخزون جوّا الصورة ينشال */
async function shrink(f: File): Promise<string> {
  const b = await createImageBitmap(f, { imageOrientation: 'from-image' });
  let url = '';
  for (const [max, q] of [
    [1280, 0.74],
    [1080, 0.66],
    [880, 0.58],
    [640, 0.5],
  ] as const) {
    const k = Math.min(1, max / Math.max(b.width, b.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(b.width * k));
    c.height = Math.max(1, Math.round(b.height * k));
    c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
    url = c.toDataURL('image/jpeg', q);
    if (url.length < 330_000) break;
  }
  b.close();
  return url;
}

/* ---------- الكتابة ---------- */
/** سطر مادة: يكتب، ويطلعله أقرب شي من السوق */
function Row({ l, set, drop, n, last }: { l: QLine; set: (l: QLine) => void; drop: () => void; n: number; last: boolean }) {
  const { cat } = useMall();
  const [on, setOn] = useState(false);
  const box = useRef<HTMLLIElement>(null);
  const hits = useMemo(() => {
    if (!on || l.i || l.n.trim().length < 2) return [];
    const seen = new Set<string>();
    return find(cat, l.n, 24)
      .items.filter((x) => !seen.has(x.n) && seen.add(x.n))
      .slice(0, 4);
  }, [cat, l.n, l.i, on]);
  const x = l.i ? cat.byId.get(l.i) : undefined;
  return (
    <li
      ref={box}
      data-empty={(last && !l.n) || undefined}
      onFocus={() => setOn(true)}
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget)) setOn(false);
      }}
    >
      <span className="qim">{x ? <img src={thumb(x)} width={64} height={64} alt="" /> : l.n ? n : <Icon n="plus" />}</span>
      <input
        aria-label={`المادة ${n}`}
        name={n === 1 ? 'lines' : undefined}
        value={l.n}
        maxLength={70}
        placeholder={n === 1 ? 'مثلاً: كاشي 60×60 مطفي' : 'مادة ثانية'}
        autoComplete="off"
        onChange={(e) => set({ n: e.target.value, q: l.q, u: l.u })}
      />
      {l.n ? (
        <>
          <input
            className="qq"
            aria-label={`كمية ${l.n}`}
            inputMode="decimal"
            dir="ltr"
            value={l.q || ''}
            onChange={(e) => set({ ...l, q: Math.min(99999, Number(latin(e.target.value).replace(/[^\d.]/g, '')) || 0) })}
          />
          <select aria-label={`وحدة ${l.n}`} value={l.u} onChange={(e) => set({ ...l, u: e.target.value })}>
            {[...new Set([l.u, ...UNITS])].map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
          <button type="button" className="x" aria-label={`شيل ${l.n}`} onClick={drop}>
            <Icon n="x" />
          </button>
        </>
      ) : null}
      {hits.length ? (
        <ul className="hits" aria-label="من السوق">
          {hits.map((h) => (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => {
                  set({ n: h.n, q: l.q, u: h.u, d: h.d, i: h.id });
                  setOn(false);
                }}
              >
                <img src={thumb(h)} width={64} height={64} alt="" />
                <span>
                  {h.n}
                  <small>من {fmt(h.p)} د.ع</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

/** اللي يوصل للمحل بالضبط: بلا اسم وبلا رقم */
function Paper({ d, pics, sector }: { d: Draft; pics: string[]; sector: string }) {
  const l = d.lines.filter((x) => x.n.trim());
  return (
    <aside className="paper" aria-label="شنو يشوف المحل">
      <small>هيچ توصل للمحل</small>
      <h2>{d.sector ? titleOf(d, sector) : 'مشروعك'}</h2>
      <p>
        {[d.area && `بـ${d.area}`, DUES.find(([k]) => k === d.due)?.[1], d.budget && `بحدود ${fmt(d.budget)} د.ع`].filter(Boolean).join('، ') || 'المنطقة، الوقت، والميزانية'}
      </p>
      <ol>
        {l.length
          ? l.slice(0, 12).map((x, i) => (
              <li key={i}>
                <span>{x.n}</span>
                <b>{x.q ? qty(x.q, x.u) : '؟'}</b>
              </li>
            ))
          : [0, 1, 2].map((i) => <li key={i} aria-hidden="true" />)}
        {l.length > 12 ? <li>و{nItems(l.length - 12)} بعد</li> : null}
      </ol>
      {pics.length ? (
        <div className="shots">
          {pics.map((p, i) => (
            <img key={i} src={p} alt="" />
          ))}
        </div>
      ) : null}
      {d.note ? <blockquote>{d.note}</blockquote> : null}
      <p className="lock">
        <Icon n="lockx" />
        اسمك ورقمك ما ينكتبون هنا. يوصلون بس للمحل اللي تختاره.
      </p>
    </aside>
  );
}

type Bad = { k: string; t: string } | null;
function Ask({ many }: { many: boolean }) {
  const { cat, cfg, acct } = useMall();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [d, setD] = useState<Draft>(() => {
    const x = draft(store.get('zm_quote'));
    const s = store.get('zm_sector');
    return { ...x, sector: x.sector || (SECTORS.some((q) => q.k === s) ? (s as SectorKey) : ''), area: x.area || (addresses()[0]?.area ?? '') };
  });
  const [me, setMe] = useState(lastCust);
  const [pics, setPics] = useState<string[]>([]);
  const [err, setErr] = useState<Bad>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setMe((v) => ({ name: v.name || lastCust().name, phone: v.phone || lastCust().phone })), [acct]);
  /* أول ما يعدّل، الغلط القديم يختفي */
  useEffect(() => setErr(null), [d, me]);
  /* المسودة تنحفظ ويا الكتابة */
  useEffect(() => {
    const t = setTimeout(() => store.set('zm_quote', d), 400);
    return () => clearTimeout(t);
  }, [d]);
  const s = SECTORS.find((x) => x.k === d.sector);
  const lines = d.lines.length && d.lines.length < MAX_LINES && !d.lines.at(-1)!.n ? d.lines : d.lines.length < MAX_LINES ? [...d.lines, { n: '', q: 1, u: 'قطعة' }] : d.lines;
  const full = d.lines.filter((l) => l.n.trim());
  const basket = byShop().flatMap((b) => b.l);
  const only = cat.shops.find((x) => x.id === d.shop);
  const put = (l: QLine[]): void => {
    const has = new Set(full.map((x) => x.i ?? x.n));
    const more = l.filter((x) => !has.has(x.i ?? x.n)).slice(0, MAX_LINES - full.length);
    setD({ ...d, lines: [...full, ...more] });
    toast(more.length ? `انضافت ${nItems(more.length)}` : 'كلها موجودة بالقائمة');
  };
  const suggest = (): void => {
    const k = kit(cat, d.space as SpaceKey, d.size ?? span(d.space as SpaceKey)[0]);
    put([...k.base, ...k.pieces].map((r) => ({ n: r.x.n, q: r.q, u: r.x.u, d: r.x.d, i: r.x.id })));
  };
  const say = (k: string) =>
    err?.k === k ? (
      <em id={`qe-${k}`} role="alert">
        {err.t}
      </em>
    ) : null;
  const send = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const p = readPhone(me.phone);
    const zero = full.find((l) => !l.q);
    const bad: Bad = !d.sector
      ? { k: 'sector', t: 'اختار نوع المشروع' }
      : d.area.trim().length < 2
        ? { k: 'area', t: 'اكتب المنطقة، حتى المحل يحسب التوصيل' }
        : !full.length
          ? { k: 'lines', t: 'اكتب مادة وحدة على الأقل' }
          : zero
            ? { k: 'lines', t: `اكتب كمية ${zero.n}` }
            : me.name.trim().length < 2
              ? { k: 'name', t: 'اكتب اسمك' }
              : !p
                ? { k: 'phone', t: WHY.phone! }
                : null;
    setErr(bad);
    if (bad) {
      const el = form.current?.querySelector<HTMLElement>(`[name=${bad.k}]`);
      el?.focus();
      el?.scrollIntoView({ block: 'center' });
      return;
    }
    setBusy(true);
    /* المادة المكتوبة بالإيد ينعرف قسمها من أقرب شي بالسوق، حتى توصل للمحل الصح */
    const ls = full.map((l): QLine => ({ ...l, n: l.n.trim(), ...(l.d ? {} : { d: find(cat, l.n, 3).items[0]?.d }) }));
    try {
      const id = await askQuote(
        { ...d, area: d.area.trim(), lines: ls },
        { name: me.name.trim(), phone: p! },
        pics.map((x) => x.slice(x.indexOf(',') + 1)),
      );
      router.replace(`/quote/?id=${id}&sent=1`);
      scrollTo(0, 0);
    } catch (x) {
      setErr({ k: 'send', t: why(x) });
      setBusy(false);
    }
  };
  return (
    <form className="cart quo" ref={form} onSubmit={(e) => void send(e)} noValidate>
      {many ? <Back /> : null}
      <header className="chead">
        <h1>اطلب تسعيرة لمشروعك</h1>
        <p>{only ? `اكتب شنو تحتاج، و${only.name} يرسلك سعره.` : 'اكتبه مرة وحدة. المحلات اللي عندها بضاعتك ترسلك أسعارها هنا، وتختار لكل مادة محلها.'}</p>
        {only ? (
          <button type="button" className="lnk" onClick={() => setD({ ...d, shop: '' })}>
            رسلها لكل المحلات المناسبة
          </button>
        ) : null}
      </header>
      <div className="two">
        <div>
          <section className="box">
            <h2>شنو تجهّز؟</h2>
            <div className="days" role="group" aria-label="نوع المشروع">
              {SECTORS.map((x, i) => (
                <button type="button" key={x.k} name={i ? undefined : 'sector'} aria-pressed={d.sector === x.k} onClick={() => setD({ ...d, sector: x.k, space: '' })}>
                  {cfg.sectors[x.k].n}
                </button>
              ))}
            </div>
            {err?.k === 'sector' ? <p className="warn">{err.t}</p> : null}
            {s ? (
              <div className="days sub" role="group" aria-label="المكان">
                {s.l.map((k) => (
                  <button type="button" key={k} aria-pressed={d.space === k} onClick={() => setD({ ...d, space: d.space === k ? '' : k })}>
                    {SPACES[k].n}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="fields">
              <label>
                المنطقة
                <input name="area" list="areas3" maxLength={40} autoComplete="address-level2" value={d.area} aria-invalid={err?.k === 'area' || undefined} onChange={(e) => setD({ ...d, area: e.target.value })} />
                {say('area')}
                <datalist id="areas3">
                  {AREAS.map((a) => (
                    <option key={a} value={a} />
                  ))}
                </datalist>
              </label>
              <label>
                المساحة بالمتر المربع، إذا تعرفها
                <input inputMode="decimal" dir="ltr" value={d.size ?? ''} onChange={(e) => setD({ ...d, size: Math.min(99999, Number(latin(e.target.value).replace(/[^\d.]/g, ''))) || null })} />
              </label>
            </div>
          </section>

          <section className="box">
            <h2>شنو تحتاج؟</h2>
            {basket.length || (d.space && hasKit(d.space)) ? (
              <div className="chips">
                {basket.length ? (
                  <button type="button" onClick={() => put(basket.map(({ x, q }) => ({ n: x.n, q, u: x.u, d: x.d, i: x.id })))}>
                    <Icon n="cart" />
                    حط اللي بالسلة
                  </button>
                ) : null}
                {d.space && hasKit(d.space) ? (
                  <button type="button" onClick={suggest}>
                    <Icon n="calc" />
                    اقترحلي قائمة {SPACES[d.space].n}
                  </button>
                ) : null}
              </div>
            ) : null}
            <ol className="qrows">
              {lines.map((l, i) => (
                <Row
                  key={i}
                  n={i + 1}
                  l={l}
                  last={i === lines.length - 1}
                  set={(x) => setD({ ...d, lines: lines.map((y, j) => (j === i ? x : y)) })}
                  drop={() => setD({ ...d, lines: lines.filter((_, j) => j !== i) })}
                />
              ))}
            </ol>
            {err?.k === 'lines' ? (
              <p className="warn" role="alert">
                {err.t}
              </p>
            ) : null}
          </section>

          <section className="box">
            <h2>صور المكان</h2>
            <p className="note">اختياري. المحل يفهم القياس والوضع أحسن. الصور يشوفها بس المحل اللي وصله طلبك، وتنمسح وحدها.</p>
            <div className="shots add">
              {pics.map((p, i) => (
                <span key={i}>
                  <img src={p} alt={`صورة ${i + 1}`} />
                  <button type="button" className="x" aria-label={`شيل الصورة ${i + 1}`} onClick={() => setPics(pics.filter((_, j) => j !== i))}>
                    <Icon n="x" />
                  </button>
                </span>
              ))}
              {pics.length < MAX_PICS ? (
                <label>
                  <Icon n="cam" />
                  صوّر أو اختار
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      const l = [...(e.target.files ?? [])].slice(0, MAX_PICS - pics.length);
                      e.target.value = '';
                      void Promise.allSettled(l.map(shrink)).then((r) => {
                        const ok = r.flatMap((x) => (x.status === 'fulfilled' ? [x.value] : []));
                        setPics((v) => [...v, ...ok].slice(0, MAX_PICS));
                        if (ok.length < l.length) toast('صورة ما انقرت. جرّب JPG أو PNG');
                      });
                    }}
                  />
                </label>
              ) : null}
            </div>
          </section>

          <section className="box">
            <h2>شوكت، وبكم؟</h2>
            <div className="days" role="group" aria-label="شوكت تحتاجها">
              {DUES.map(([k, t]) => (
                <button type="button" key={k} aria-pressed={d.due === k} onClick={() => setD({ ...d, due: d.due === k ? '' : k })}>
                  {t}
                </button>
              ))}
            </div>
            <div className="fields">
              <label>
                ميزانيتك بالدينار، اختياري
                <input
                  inputMode="numeric"
                  dir="ltr"
                  value={d.budget ? d.budget.toLocaleString('en-US') : ''}
                  onChange={(e) => setD({ ...d, budget: Math.min(1e11, Number(latin(e.target.value).replace(/\D/g, ''))) || null })}
                />
              </label>
              <label className="w2">
                شي ثاني لازم يعرفه المحل
                <textarea rows={3} maxLength={800} value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} />
              </label>
            </div>
          </section>

          <section className="box">
            <h2>شلون نوصلك؟</h2>
            <div className="fields">
              <label>
                الاسم
                <input name="name" autoComplete="name" maxLength={60} value={me.name} aria-invalid={err?.k === 'name' || undefined} onChange={(e) => setMe({ ...me, name: e.target.value })} />
                {say('name')}
              </label>
              <label>
                الموبايل
                <input name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" maxLength={20} placeholder="0770 000 0000" value={me.phone} aria-invalid={err?.k === 'phone' || undefined} onChange={(e) => setMe({ ...me, phone: e.target.value })} />
                {say('phone')}
              </label>
            </div>
            {err?.k === 'send' ? (
              <p className="warn" role="alert">
                {err.t}
              </p>
            ) : null}
            <button className="btn y big" disabled={busy || cfg.stop.on}>
              {cfg.stop.on ? 'الطلبات متوقفة هسه' : busy ? 'يرسل…' : 'اطلب التسعيرة'}
            </button>
            <p className="note">بلا أي التزام. إذا ما عجبك ولا سعر، سدّها وخلص.</p>
          </section>
        </div>
        <Paper d={{ ...d, lines: full }} pics={pics} sector={s ? cfg.sectors[s.k].n : ''} />
      </div>
    </form>
  );
}

/* ---------- العروض ---------- */
const daysText = (n: number | null): string => (n === null ? '' : n === 0 ? 'يوصل نفس اليوم' : `يوصل خلال ${cnt(n, 'يوم', 'يومين', 'أيام', 'يوم')}`);
const OLD: Partial<Record<QOffer['status'], string>> = { won: 'اخترته', lost: 'ما اخترته', old: 'خلصت مدته' };

/** الجدول: كل صف مادة، وكل عمود محل. ضغطة على السعر تختار محله */
function Compare({ q, pick, set }: { q: Quote; pick: Pick_; set: (p: Pick_) => void }) {
  const l = openOffers(q);
  const live = q.status === 'open' && l.length > 0;
  const cols = live ? l : q.offers;
  return (
    <div className="cmp" style={{ '--n': cols.length } as React.CSSProperties} data-live={live || undefined}>
      <div className="cmph">
        <span />
        {cols.map((o) => (
          <div key={o.id} data-s={o.status}>
            <h3>{o.name}</h3>
            <p>{[o.area, daysText(o.days)].filter(Boolean).join('، ')}</p>
            {o.whole ? <p className="whole">السعر للكل سوا</p> : null}
            {o.note ? <blockquote>{o.note}</blockquote> : null}
            <small>{live ? `العرض لحد ${day(o.until)}` : OLD[o.status]}</small>
          </div>
        ))}
      </div>
      {q.lines.map((x, i) => {
        const low = live && l.filter((o) => o.prices[i]).length > 1 ? lowOf(q, i) : 0;
        return (
          <div className="cmpr" key={i} role="radiogroup" aria-label={x.n}>
            <div>
              <b>{x.n}</b>
              <small>{qty(x.q, x.u)}</small>
              {live && pick[i] ? (
                <button type="button" className="lnk" onClick={() => set(choose(q, pick, i, 0))}>
                  ما اريدها
                </button>
              ) : null}
            </div>
            {cols.map((o) => {
              const p = o.prices[i];
              if (!p)
                return (
                  <span key={o.id} className="nil">
                    <i>{o.name}</i>
                    ما عنده
                  </span>
                );
              const on = live && pick[i] === o.id;
              return (
                <label key={o.id} data-on={on || undefined}>
                  {live ? <input type="radio" name={`l${i}`} checked={on} onChange={() => set(choose(q, pick, i, o.id))} /> : null}
                  <i>{o.name}</i>
                  <b>{fmt(sumOf(x, p))}</b>
                  <small>
                    {fmt(p.p)} لكل {x.u}
                    {low === p.p ? <u>الأقل</u> : null}
                  </small>
                  {p.n ? <small>{p.n}</small> : null}
                </label>
              );
            })}
          </div>
        );
      })}
      <div className="cmpf">
        <div>
          <b>كل موادهم ويا التوصيل</b>
        </div>
        {cols.map((o) => (
          <p key={o.id}>
            <i>{o.name}</i>
            <b>{fmt(o.total)}</b>
            <small>{o.fee ? `منها ${fmt(o.fee)} توصيل` : 'التوصيل مجاني'}</small>
          </p>
        ))}
      </div>
    </div>
  );
}

/** العنوان والموعد، وبعدها كل محل يصير إله طلب */
function Take({ q, pick, close }: { q: Quote; pick: Pick_; close: () => void }) {
  const router = useRouter();
  const a0 = addresses().find((x) => x.area === q.area) ?? addresses()[0];
  const [f, setF] = useState({ area: a0?.area ?? q.area, mark: a0?.mark ?? '', floor: a0?.floor ?? FLOORS[0]!, day: 0, slot: '' as '' | 'am' | 'pm' | 'ev' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const { parts, total } = split(q, pick);
  const days = Array.from({ length: 6 }, (_, i) => new Date().setHours(12, 0, 0, 0) + (i + 1) * 864e5);
  const send = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (f.area.trim().length < 2 || f.mark.trim().length < 3) return setErr('اكتب المنطقة وأقرب نقطة دالة حتى يلكاك السائق');
    setErr('');
    setBusy(true);
    const a = cleanAddr({ ...(a0?.area === f.area.trim() ? a0 : {}), area: f.area.trim(), mark: f.mark.trim(), floor: f.floor });
    try {
      const made = await takeOffers(q, pick, { addr: addrLine(a), floor: f.floor, day: f.day, slot: f.day ? f.slot || 'am' : '' });
      store.set('tsh_last', { made, bad: [] });
      router.push('/orders/?new=1');
    } catch (x) {
      setErr(why(x));
      void loadQuotes().catch(() => undefined);
      setBusy(false);
    }
  };
  return (
    <Sheet title="وين نوصّلها؟" close={close}>
      <form className="take" onSubmit={(e) => void send(e)} noValidate>
        <label>
          المنطقة
          <input value={f.area} maxLength={40} onChange={(e) => setF({ ...f, area: e.target.value })} />
        </label>
        <label>
          أقرب نقطة دالة
          <input value={f.mark} maxLength={120} placeholder="قرب جامع، صيدلية، مدرسة" onChange={(e) => setF({ ...f, mark: e.target.value })} />
        </label>
        <label>
          الطابق
          <select value={f.floor} onChange={(e) => setF({ ...f, floor: e.target.value })}>
            {FLOORS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          شوكت يناسبك؟
          <select value={f.day} onChange={(e) => setF({ ...f, day: Number(e.target.value) })}>
            <option value={0}>بأقرب وقت</option>
            {days.map((d) => (
              <option key={d} value={d}>
                {day(d)}
              </option>
            ))}
          </select>
        </label>
        <ul className="parts">
          {parts.map((x) => (
            <li key={x.o.id}>
              <span>
                {x.o.name}
                <small>
                  {nItems(x.l.length)}، {x.o.fee ? `توصيل ${fmt(x.o.fee)}` : 'توصيل مجاني'}
                </small>
              </span>
              <b>{fmt(x.sum + x.o.fee)}</b>
            </li>
          ))}
        </ul>
        {err ? (
          <p className="warn" role="alert">
            {err}
          </p>
        ) : null}
        <button className="btn y wide" disabled={busy}>
          {busy ? 'يرسل…' : `اطلبها بـ${fmt(total)} د.ع`}
        </button>
      </form>
    </Sheet>
  );
}

function View({ q, sent }: { q: Quote; sent: boolean }) {
  const { cfg } = useMall();
  const l = openOffers(q);
  const [skip, setSkip] = useState<ReadonlySet<number>>(new Set());
  const best = useMemo(() => cheapest(q, skip), [q, skip]);
  const [own, setOwn] = useState<Pick_ | null>(null);
  const [ends, setEnds] = useState(false);
  const [go, setGo] = useState(false);
  const [pics, setPics] = useState<string[]>([]);
  /* عرض جديد أو تغيّر سعر: الاختيار اليدوي يبقى إذا بعده صالح، وإلا يرجع للأرخص */
  const ids = l.map((o) => o.id);
  const pick = own?.every((x) => !x || ids.includes(x)) ? own : best;
  const { parts, total, miss } = split(q, pick);
  const live = q.status === 'open' && l.length > 0;
  const alone = l.filter((o) => o.prices.every(Boolean));
  const same = (a: Pick_): boolean => a.join() === pick.join();
  useEffect(() => {
    if (q.pics) quotePhotos(q.id).then(setPics, () => undefined);
  }, [q.id, q.pics]);
  return (
    <div className="cart quo">
      <Back />
      <header className="chead">
        <h1>{titleOf(q, cfg.sectors[q.sector].n)}</h1>
        <p>
          {[q.area, nItems(q.lines.length), DUES.find(([k]) => k === q.due)?.[1], when(q.t)].filter(Boolean).join('، ')}. رقمها <bdi dir="ltr">{q.id}</bdi>
        </p>
      </header>
      {sent && !q.offers.length ? (
        <p className="okay" role="status">
          <Icon n="ok" />
          {q.to ? `وصلت إلى ${nShops(q.to)}. أول ما يرسل محل سعره يطلع هنا.` : 'وصلت لإدارة المول، وترسلها للمحلات المناسبة. الأسعار تطلع هنا.'}
        </p>
      ) : null}
      {q.status === 'done' ? (
        <p className="okay" role="status">
          <Icon n="ok" />
          <span>
            انحسمت، وصارت {cnt(q.orders.length, 'طلب واحد', 'طلبين', 'طلبات', 'طلب')}. <Link href="/orders/">تابعها من طلباتي</Link>
          </span>
        </p>
      ) : q.status === 'close' ? (
        <p className="okay">
          <Icon n="lockx" />
          <span>
            هاي التسعيرة مسدودة. <Link href="/quote/?new=1" onClick={() => ask({ ...q, id: '' })}>اطلبها من جديد</Link>
          </span>
        </p>
      ) : null}
      {q.status === 'open' ? <Ping t={q.offers.length ? 'نخبرك إذا وصل عرض ثاني.' : 'نخبرك أول ما يوصل سعر.'} /> : null}
      {q.offers.length ? (
        <section className="offs" aria-labelledby="of">
          <header>
            <h2 id="of">{live ? `عندك ${nOffers(l.length)}` : 'العروض'}</h2>
            {live && l.length > 1 ? (
              <div className="chips" role="group" aria-label="اختيار سريع">
                <button type="button" aria-pressed={same(best)} onClick={() => { setSkip(new Set()); setOwn(null); }}>
                  الأرخص ويا التوصيل
                </button>
                {alone.map((o) => (
                  <button type="button" key={o.id} aria-pressed={pick.every((x) => x === o.id)} onClick={() => setOwn(q.lines.map(() => o.id))}>
                    كلها من {o.name}
                  </button>
                ))}
              </div>
            ) : null}
          </header>
          <Compare
            q={q}
            pick={pick}
            set={(p) => {
              setSkip(new Set(p.flatMap((x, i) => (x ? [] : [i]))));
              setOwn(p);
            }}
          />
        </section>
      ) : (
        <section className="offs">
          <ol className="wants">
            {q.lines.map((x, i) => (
              <li key={i}>
                <span>{x.n}</span>
                <b>{qty(x.q, x.u)}</b>
              </li>
            ))}
          </ol>
        </section>
      )}
      {pics.length ? (
        <div className="shots" aria-label="صور المكان">
          {pics.map((p, i) => (
            <img key={i} src={p} alt={`صورة المكان ${i + 1}`} loading="lazy" />
          ))}
        </div>
      ) : null}
      {q.note ? <blockquote className="qnote">{q.note}</blockquote> : null}
      {q.status === 'open' ? (
        <button type="button" className="lnk" onClick={() => setEnds(true)}>
          ما احتاجها بعد، سدّها
        </button>
      ) : null}
      {live ? (
        <div className="cbar">
          <p aria-live="polite">
            <small>
              {parts.length ? `من ${nShops(parts.length)}، ويا التوصيل` : 'اختار سعر من الجدول'}
              {parts.length && miss ? `، و${nItems(miss)} ما اخترتها` : ''}
            </small>
            <Price n={total} />
          </p>
          <button type="button" className="btn y big" disabled={!parts.length || cfg.stop.on} onClick={() => setGo(true)}>
            كمّل الطلب
          </button>
        </div>
      ) : null}
      {go ? <Take q={q} pick={pick} close={() => setGo(false)} /> : null}
      {ends ? (
        <Sheet title="تسد هاي التسعيرة؟" close={() => setEnds(false)}>
          <p>المحلات اللي رسلت سعر يوصلها خبر إنك ما تحتاجها.</p>
          <button
            type="button"
            className="btn y wide"
            onClick={() =>
              void closeQuote(q.id)
                .then(() => toast('انسدت التسعيرة'))
                .catch((e: unknown) => toast(why(e)))
                .finally(() => setEnds(false))
            }
          >
            سدّها
          </button>
        </Sheet>
      ) : null}
    </div>
  );
}

function Mine({ l }: { l: Quote[] }) {
  const { cfg } = useMall();
  return (
    <div className="cart quo">
      <header className="chead">
        <h1>تسعيراتك</h1>
        <Link className="btn y" href="/quote/?new=1">
          <Icon n="plus" />
          تسعيرة جديدة
        </Link>
      </header>
      <ul className="qlist">
        {l.map((q) => {
          const n = openOffers(q).length;
          return (
            <li key={q.id} data-s={q.status}>
              <Link href={`/quote/?id=${q.id}`}>
                <h2>{titleOf(q, cfg.sectors[q.sector].n)}</h2>
                <p>
                  {q.area}، {nItems(q.lines.length)}، {when(q.t)}
                </p>
                <b>{q.status === 'done' ? 'صارت طلب' : q.status === 'close' ? 'مسدودة' : n ? `${nOffers(n)}، من ${fmt(Math.min(...openOffers(q).map((o) => o.total)))} د.ع` : 'تنتظر الأسعار'}</b>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function QuotePage() {
  const sp = useSearchParams();
  const { quotes, mode } = useMall();
  const id = sp.get('id');
  const [seen, setSeen] = useState(false);
  useEffect(() => void loadQuotes().catch(() => undefined).finally(() => setSeen(true)), []);
  if (id) {
    const q = quotes.find((x) => x.id === id);
    if (q) return <View key={id} q={q} sent={sp.has('sent')} />;
    if (!seen && mode !== 'off') return <p className="load">يفتح…</p>;
    return <Empty title="ما لكينا هاي التسعيرة" text="تنفتح بس من الجهاز اللي طلبها، أو من حساب صاحبها." href="/quote/?new=1" cta="اطلب تسعيرة" />;
  }
  if (sp.has('new') || !quotes.length) return <Ask many={quotes.length > 0} />;
  return <Mine l={quotes} />;
}
