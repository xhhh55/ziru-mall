'use client';
// الإعلانات: أول شي يشوفه الزبون. فيديو، صورة، أو قطع تتحرك
import { useEffect, useRef, useState } from 'react';
import { HOUSE_ADS, MAX_AD, STILL_AD } from '@/lib/ads';
import { arr, asset, fmt, obj, str, uid } from '@/lib/base';
import { DEPTS, plain } from '@/lib/catalog';
import { SECTORS } from '@/lib/config';
import { useAct, useApp, useLoad } from '~/lib/app';
import { DEPT, shops, type ShopRow } from '~/lib/data';
import { db, media, must, Oops, shrink, upload, wipe } from '~/lib/db';
import { ask, Btn, Empty, Field, Head, Seg, Sheet, Switch, Wait } from './kit';
import { Library } from './Photo';
import { Icon } from './Icon';

export interface AdRow {
  id: string;
  on: boolean;
  kind: 'video' | 'image' | 'motion';
  t: string;
  say: string;
  cta: string;
  go: string;
  up: string;
  tall: string;
  ink: 'k' | 'w';
  p: string[];
  [k: string]: unknown;
}
interface Val {
  list: AdRow[];
  off: string[];
}
const clean = (v: unknown): AdRow => {
  const a = obj(v);
  return { ...a, id: str(a.id, 40) || uid('a'), on: a.on !== false, kind: a.kind === 'video' ? 'video' : a.up ? 'image' : 'motion', t: str(a.t, 40), say: str(a.say, 90), cta: str(a.cta, 20), go: str(a.go, 60), up: str(a.up, 80), tall: str(a.tall, 80), ink: a.ink === 'w' ? 'w' : 'k', p: arr(a.p).filter((x): x is string => typeof x === 'string').slice(0, 4) };
};
export async function siteGet(key: string): Promise<Record<string, unknown>> {
  const r = must(await db().from('site').select('val').eq('key', key).maybeSingle()) as { val: unknown } | null;
  return obj(r?.val);
}
export async function siteSet(key: string, val: Record<string, unknown>): Promise<void> {
  must(await db().from('site').upsert({ key, val }, { onConflict: 'key' }).select('key'));
}
const KIND = { video: 'فيديو', image: 'صورة', motion: 'قطع تتحرك' } as const;
const PAGES: [string, string][] = [
  ['stores', 'كل المحلات'],
  ['market', 'السوق'],
  ['deals', 'العروض'],
  ['atelier', 'الأتيليه: غرف جاهزة'],
  ['calculator', 'الحاسبة'],
  ['studio', 'صوّر غرفتك'],
  ['quote', 'اطلب تسعيرة'],
  ['support', 'الدعم'],
];
/** وين يودّي: صفحات الموقع بس */
export function GoPick({ v, set, shops }: { v: string; set: (v: string) => void; shops: ShopRow[] }) {
  return (
    <select value={v} onChange={(e) => set(e.target.value)}>
      <option value="">اختار الصفحة</option>
      <optgroup label="صفحات">
        {PAGES.map(([k, n]) => (
          <option key={k} value={k}>
            {n}
          </option>
        ))}
        {SECTORS.map((s) => (
          <option key={s.k} value={`sector-${s.k}`}>
            قطاع {s.n}
          </option>
        ))}
      </optgroup>
      <optgroup label="محل">
        {shops.map((s) => (
          <option key={s.id} value={`shop-${s.id}`}>
            {s.name}
          </option>
        ))}
      </optgroup>
      <optgroup label="قسم">
        {DEPT.map(([k, n]) => (
          <option key={k} value={`dept-${k}`}>
            {n}
          </option>
        ))}
      </optgroup>
      {v.startsWith('item-') ? <option value={v}>منتج محدد</option> : null}
    </select>
  );
}
export const goName = (g: string, l: ShopRow[]): string => {
  const [t, id] = [g.slice(0, g.indexOf('-')), g.slice(g.indexOf('-') + 1)];
  if (t === 'shop') return l.find((s) => s.id === id)?.name ?? 'محل محذوف';
  if (t === 'dept') return DEPTS[id as keyof typeof DEPTS] ?? '';
  if (t === 'sector') return SECTORS.find((s) => s.k === id)?.n ?? '';
  if (t === 'item') return 'منتج';
  return PAGES.find(([k]) => k === g)?.[1] ?? 'كل المحلات';
};
function Shot({ a }: { a: Pick<AdRow, 'kind' | 'up' | 'p'> }) {
  if (a.kind === 'video' && a.up) return <video src={`${media(`ads/${a.up}`)}#t=0.5`} muted playsInline preload="metadata" />;
  if (a.up) return <img src={media(`ads/${a.up}`)} alt="" loading="lazy" />;
  return (
    <span className="pcs">
      {a.p.map((k) => (
        <img key={k} src={plain({ im: k }, true)} alt="" />
      ))}
    </span>
  );
}
export function AdsPage() {
  const { v } = useApp();
  const [busy, run] = useAct();
  const [open, setOpen] = useState<AdRow | 'new' | null>(null);
  const sl = useLoad(shops, [v.shops]);
  const q = useLoad(async (): Promise<Val> => {
    const r = await siteGet('ads');
    return { list: arr(r.list).map(clean), off: arr(r.off).filter((x): x is string => typeof x === 'string') };
  }, [v.site]);
  const [loc, setLoc] = useState<Val | null>(null);
  useEffect(() => setLoc(null), [q.d]);
  const d = loc ?? q.d;
  const keep = (n: Val, t?: string): Promise<boolean> => {
    setLoc(n);
    return run(async () => {
      try {
        await siteSet('ads', { list: n.list.map((a, i) => ({ ...a, o: i })), off: n.off });
      } catch (e) {
        setLoc(null);
        throw e;
      }
      q.again();
    }, t);
  };
  const swap = (i: number, j: number): void => {
    const l = [...d!.list];
    l.splice(j, 0, l.splice(i, 1)[0]!);
    void keep({ ...d!, list: l }, 'تغيّر الترتيب');
  };
  const live = d ? d.list.filter((a) => a.on).length + HOUSE_ADS.filter((a) => !d.off.includes(a.id)).length : 0;
  return (
    <>
      <Head t="الإعلانات" say="أول شي يطلع بالموقع. إعلاناتك أول، وبعدها إعلانات المول.">
        <Btn y i="plus" onClick={() => setOpen('new')}>
          إعلان جديد
        </Btn>
      </Head>
      <Wait q={q}>
        {() => (
          <>
            {live > 8 ? <p className="bar">الموقع يعرض أول 8 إعلانات. عندك {fmt(live)} مفتوحة.</p> : null}
            {live === 0 ? <p className="bar bad">كل الإعلانات مسدودة، فشاشة الإعلانات تختفي من الموقع.</p> : null}
            {d!.list.length ? (
              <ul className="ads">
                {d!.list.map((a, i) => (
                  <li key={a.id} data-off={!a.on || undefined}>
                    <button type="button" className="shot" aria-label={`عدّل ${a.t || 'الإعلان'}`} onClick={() => setOpen(a)}>
                      <Shot a={a} />
                    </button>
                    <div>
                      <b>{a.t || 'بلا عنوان'}</b>
                      <small>
                        {KIND[a.kind]}، يودّي: {goName(a.go, sl.d ?? [])}
                      </small>
                    </div>
                    <span className="mv">
                      <button type="button" className="ib" disabled={i === 0 || busy} aria-label="قدّمه" onClick={() => swap(i, i - 1)}>
                        <Icon n="up" />
                      </button>
                      <button type="button" className="ib dn" disabled={i === d!.list.length - 1 || busy} aria-label="أخّره" onClick={() => swap(i, i + 1)}>
                        <Icon n="up" />
                      </button>
                    </span>
                    <Switch on={a.on} busy={busy} label={`${a.t} مفتوح`} set={(on) => void keep({ ...d!, list: d!.list.map((x) => (x.id === a.id ? { ...x, on } : x)) }, on ? 'صار بالموقع' : 'توگف الإعلان')} />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty t="بعد ماكو إعلانات منك" say={`ارفع فيديو لحد ${MAX_AD} ثانية، صورة، أو خلي قطع من السوق تتحرك.`} />
            )}
            <h2 className="h2">إعلانات المول</h2>
            <ul className="ads">
              {HOUSE_ADS.map((a) => (
                <li key={a.id} data-off={d!.off.includes(a.id) || undefined}>
                  <span className="shot">
                    <img src={a.src ?? asset(`img/rm/${a.room}-h.webp`)} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
                  </span>
                  <div>
                    <b>{a.title}</b>
                    <small>{a.say}</small>
                  </div>
                  <Switch on={!d!.off.includes(a.id)} busy={busy} label={`${a.title} مفتوح`} set={(on) => void keep({ ...d!, off: on ? d!.off.filter((x) => x !== a.id) : [...d!.off, a.id] }, 'انحفظ')} />
                </li>
              ))}
            </ul>
          </>
        )}
      </Wait>
      {open && d ? (
        <AdSheet
          a={open === 'new' ? null : open}
          shops={sl.d ?? []}
          onClose={() => setOpen(null)}
          save={async (n) => {
            const l = d.list.some((x) => x.id === n.id) ? d.list.map((x) => (x.id === n.id ? n : x)) : [n, ...d.list];
            return keep({ ...d, list: l }, 'الإعلان صار بالموقع');
          }}
          drop={async (x) => keep({ ...d, list: d.list.filter((y) => y.id !== x.id) }, 'انحذف الإعلان')}
        />
      ) : null}
    </>
  );
}
const MB = 1048576;
async function length(f: Blob): Promise<number> {
  const v = document.createElement('video');
  v.preload = 'metadata';
  v.src = URL.createObjectURL(f);
  try {
    await new Promise((y, n) => {
      v.onloadedmetadata = y;
      v.onerror = () => n(new Oops('الفيديو ما ينقرا. جرّب MP4'));
    });
    return v.duration;
  } finally {
    URL.revokeObjectURL(v.src);
  }
}
function AdSheet({ a, shops, onClose, save, drop }: { a: AdRow | null; shops: ShopRow[]; onClose: () => void; save: (a: AdRow) => Promise<boolean>; drop: (a: AdRow) => Promise<boolean> }) {
  const [first] = useState<AdRow>(() => a ?? { id: uid('a'), on: true, kind: 'image', t: '', say: '', cta: '', go: '', up: '', tall: '', ink: 'k', p: [] });
  const [f, setF] = useState(first);
  const [lib, setLib] = useState(false);
  const [busy, run] = useAct();
  const ref = useRef<HTMLInputElement>(null);
  const slot = useRef<'up' | 'tall'>('up');
  const up = (x: Partial<AdRow>): void => setF((o) => ({ ...o, ...x }));
  const pick = (s: 'up' | 'tall'): void => {
    slot.current = s;
    ref.current!.accept = f.kind === 'video' ? 'video/mp4,video/webm' : 'image/*';
    ref.current!.click();
  };
  const take = (file: File): void =>
    void run(async () => {
      let b: Blob = file;
      if (f.kind === 'video') {
        if (!/^video\/(mp4|webm)$/.test(file.type)) throw new Oops('الفيديو لازم MP4 أو WebM');
        if (file.size > 32 * MB) throw new Oops('الفيديو أكبر من 32 ميگا. صغّره أول');
        const s = await length(file);
        if (s > MAX_AD + 0.5) throw new Oops(`الفيديو ${Math.round(s)} ثانية. الحد ${MAX_AD}`);
      } else b = await shrink(file, slot.current === 'tall' ? 1600 : 2400, 0.82);
      const p = (await upload('ads', b)).slice(4);
      up(slot.current === 'tall' ? { tall: p } : { up: p });
    });
  const done = async (): Promise<void> => {
    if (f.kind === 'motion' ? !(f.t.trim() && f.p.length) : !f.up) return void run(async () => { throw new Oops(f.kind === 'motion' ? 'اكتب عنوان واختار قطعة وحدة على الأقل' : f.kind === 'video' ? 'ارفع الفيديو أول' : 'ارفع الصورة أول'); });
    if (!f.go) return void run(async () => { throw new Oops('اختار وين يودّي الإعلان'); });
    const n = f.kind === 'motion' ? { ...f, up: '', tall: '' } : { ...f, p: [] };
    if (await save(n)) {
      void wipe([first.up, first.tall].filter((x) => x && x !== n.up && x !== n.tall).map((x) => `ads/${x}`));
      onClose();
    }
  };
  return (
    <Sheet
      title={a ? 'تعديل الإعلان' : 'إعلان جديد'}
      onClose={onClose}
      dirty={JSON.stringify(f) !== JSON.stringify(first)}
      foot={
        <>
          <Btn y busy={busy} onClick={() => void done()}>
            {a ? 'احفظ' : 'انشره'}
          </Btn>
          {a ? (
            <Btn
              className="ghost"
              busy={busy}
              onClick={async () => {
                if (await ask({ t: 'تحذف الإعلان؟', yes: 'احذفه', bad: true })) {
                  if (await drop(a)) {
                    void wipe([a.up, a.tall].filter(Boolean).map((x) => `ads/${x}`));
                    onClose();
                  }
                }
              }}
            >
              احذفه
            </Btn>
          ) : null}
        </>
      }
    >
      <Seg
        l={[
          ['image', 'صورة'],
          ['video', 'فيديو'],
          ['motion', 'قطع تتحرك'],
        ]}
        v={f.kind}
        set={(kind) => up({ kind, ...(kind !== f.kind ? { up: '', tall: '' } : {}) })}
        label="نوع الإعلان"
      />
      <input
        ref={ref}
        type="file"
        hidden
        onChange={(e) => {
          const x = e.target.files?.[0];
          e.target.value = '';
          if (x) take(x);
        }}
      />
      {f.kind === 'motion' ? (
        <section className="sec">
          <h3>القطع</h3>
          <ul className="phl">
            {f.p.map((k) => (
              <li key={k}>
                <img src={plain({ im: k }, true)} alt="" width={96} height={96} />
                <button type="button" aria-label="شيلها" onClick={() => up({ p: f.p.filter((x) => x !== k) })}>
                  <Icon n="x" />
                </button>
              </li>
            ))}
            {f.p.length < 4 ? (
              <li>
                <button type="button" className="add" onClick={() => setLib(true)}>
                  <Icon n="plus" />
                  قطعة
                </button>
              </li>
            ) : null}
          </ul>
          <small className="mut">لحد 4 قطع، تتحرك جنب العنوان.</small>
        </section>
      ) : (
        <section className="sec">
          {f.up ? (
            <div className="adv" data-ink={f.ink}>
              <Shot a={f} />
              {f.t ? (
                <p>
                  <b>{f.t}</b>
                  {f.say ? <span>{f.say}</span> : null}
                </p>
              ) : null}
            </div>
          ) : null}
          <div className="row">
            <Btn i={f.kind === 'video' ? 'play' : 'cam'} y={!f.up} busy={busy} onClick={() => pick('up')}>
              {busy ? 'يرتفع' : f.up ? 'بدّله' : f.kind === 'video' ? 'ارفع الفيديو' : 'ارفع الصورة'}
            </Btn>
            {f.up ? (
              <Btn className="ghost" i="cam" busy={busy} onClick={() => pick('tall')}>
                {f.tall ? 'بدّل نسخة الموبايل' : 'نسخة طولية للموبايل'}
              </Btn>
            ) : null}
          </div>
          <small className="mut">{f.kind === 'video' ? `بالعرض 1920×1080، لحد ${MAX_AD} ثانية و32 ميگا، وبلا صوت أول ما يفتح.` : `بالعرض 2400×1200 أو أكبر، وتبقى ${STILL_AD} ثواني.`}</small>
        </section>
      )}
      <div className="form">
        <Field t="العنوان" say={`${f.t.length} من 40`}>
          <input value={f.t} maxLength={40} onChange={(e) => up({ t: e.target.value })} />
        </Field>
        <Field t="سطر تحت العنوان">
          <input value={f.say} maxLength={90} onChange={(e) => up({ say: e.target.value })} />
        </Field>
        <div className="two">
          <Field t="وين يودّي">
            <GoPick v={f.go} set={(go) => up({ go })} shops={shops} />
          </Field>
          <Field t="كلام الزر">
            <input value={f.cta} maxLength={20} placeholder="شوف العرض" onChange={(e) => up({ cta: e.target.value })} />
          </Field>
        </div>
        {f.kind !== 'motion' ? (
          <div className="fld" data-row>
            <span>
              الكتابة بيضة
              <small>إذا الصورة غامگة</small>
            </span>
            <Switch on={f.ink === 'w'} set={(x) => up({ ink: x ? 'w' : 'k' })} label="الكتابة بيضة" />
          </div>
        ) : null}
      </div>
      {lib ? (
        <Library
          onClose={() => setLib(false)}
          pick={(im) => {
            up({ p: [...new Set([...f.p, im])].slice(0, 4) });
            setLib(false);
          }}
        />
      ) : null}
    </Sheet>
  );
}
