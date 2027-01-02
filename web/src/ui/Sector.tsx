'use client';
// سكني، تجاري، خدمي: ثلاث أبواب، وكل باب يفتح على أماكنه وقائمة تجهيزه
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { cnt, fmt, nItems, nShops, store } from '@/lib/base';
import { inSpace, sold, SPACES, uniq } from '@/lib/catalog';
import { isSector, SECTORS, sectorsOf, type SectorKey } from '@/lib/config';
import { add, ask, toast, useMall } from '@/lib/engine';
import { feeTo } from '@/lib/zone';
import { hasKit, kit, span, type KitRow } from '@/lib/kits';
import { own, SECTOR_ROOM } from '@/lib/pics';
import { asLine } from '@/lib/quotes';
import { ROOMS } from '@/lib/rooms';
import type { Offer, SpaceKey } from '@/lib/types';
import { Grid, Price, Shot, Stepper } from './bits';
import { Icon } from './Icon';
import { RoomPic, Rooms } from './Room';
import { Fronts } from './Stores';

const Pic3 = ({ k, eager }: { k: SectorKey; eager?: boolean }) => {
  const { cfg } = useMall();
  const src = own(cfg, `sector.${k}`);
  return src ? (
    <img src={src} width={1600} height={1000} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" />
  ) : (
    <RoomPic k={SECTOR_ROOM[k]} eager={eager} sizes="(max-width: 640px) 60vw, 62vw" />
  );
};
/** الأبواب الثلاثة: المفتوح ياخذ أكثر الصف، والباقي ينفتح بضغطة */
export function Doors({ on, set, eager }: { on: SectorKey; set: (k: SectorKey) => void; eager?: boolean }) {
  const { cfg } = useMall();
  return (
    <div className="doors" role="group" aria-label="نوع المشروع">
      {SECTORS.map((s) => (
        <button type="button" key={s.k} aria-pressed={on === s.k} onClick={() => set(s.k)}>
          <Pic3 k={s.k} eager={eager} />
          <b>{cfg.sectors[s.k].n}</b>
        </button>
      ))}
    </div>
  );
}

/** بالرئيسية: الأبواب، وتحتها أماكن الباب المفتوح */
export function Sectors({ t }: { t?: string }) {
  const { cfg } = useMall();
  const [on, setOn] = useState<SectorKey>('home');
  const s = SECTORS.find((x) => x.k === on)!;
  return (
    <section className="secs" aria-labelledby="sx">
      <header className="hd">
        <h2 id="sx">{t || 'شنو تجهّز؟'}</h2>
      </header>
      <Doors on={on} set={setOn} />
      <div className="secp" key={on}>
        <div>
          <h3>{cfg.sectors[on].n}</h3>
          <p>{cfg.sectors[on].t}</p>
        </div>
        <nav className="chips" aria-label={`أماكن ${cfg.sectors[on].n}`}>
          {s.l.map((k) => (
            <Link key={k} href={`/sector/?k=${on}&s=${k}`}>
              {SPACES[k].n}
            </Link>
          ))}
        </nav>
        <div className="prow">
          <Link className="btn k" href={`/sector/?k=${on}`}>
            جهّز مشروعك
          </Link>
          <Link className="btn" href="/quote/?new=1" onClick={() => ask({ sector: on })}>
            اطلب تسعيرة
          </Link>
        </div>
      </div>
    </section>
  );
}

/** قائمة تجهيز المكان: تتحسب على المساحة، وتنشال وتنضاف وتنزل بالسلة سوا */
function KitList({ k }: { k: SpaceKey }) {
  const { cat, mode, place } = useMall();
  const router = useRouter();
  const wait = mode === 'wait' && !cat.items.length;
  const [at, lo, hi] = span(k);
  const [m, setM] = useState(at);
  const [own1, setOwn] = useState<Record<string, number>>({});
  const [off, setOff] = useState(new Set<string>());
  useEffect(() => {
    setM(at);
    setOwn({});
    setOff(new Set());
  }, [k, at]);
  const { base, pieces } = useMemo(() => kit(cat, k, m), [cat, k, m]);
  const all = [...base, ...pieces];
  const q = (r: KitRow): number => own1[r.key] ?? r.q;
  const live = all.filter((r) => !off.has(r.key));
  /* اللي عند المحلات هسه ينحسب، والباقي ينكتب بالتسعيرة */
  const have = live.filter((r) => sold(r.x));
  const sum = have.reduce((a, r) => a + r.x.p * q(r), 0);
  const shops = [...new Set(have.map((r) => r.x.shop))];
  const fee = shops.reduce((a, s) => a + (feeTo(s, place) ?? 0), 0);
  const flip = (key: string): void => {
    const s = new Set(off);
    if (!s.delete(key)) s.add(key);
    setOff(s);
  };
  const part = (t: string, l: KitRow[]) =>
    l.length ? (
      <section>
        <h3>{t}</h3>
        <ul>
          {l.map((r) => (
            <li key={r.key} data-off={off.has(r.key) || undefined}>
              <Shot x={r.x} sizes="200px" />
              <div>
                {r.why ? <small>{r.why}</small> : null}
                {sold(r.x) ? (
                  <Link href={`/product/?id=${r.x.id}`}>
                    <b>{r.x.n}</b>
                  </Link>
                ) : (
                  <b>{r.x.n}</b>
                )}
                {sold(r.x) ? <small>{r.x.shop.name}</small> : null}
              </div>
              <Stepper v={q(r)} label={`كمية ${r.x.n}`} set={(n) => (n > 0 ? setOwn({ ...own1, [r.key]: n }) : flip(r.key))} />
              {sold(r.x) ? <Price n={r.x.p * q(r)} /> : <small className="price">{wait ? '' : 'بالتسعيرة'}</small>}
              <button type="button" className="x" aria-pressed={!off.has(r.key)} aria-label={off.has(r.key) ? `رجّع ${r.x.n}` : `شيل ${r.x.n}`} onClick={() => flip(r.key)}>
                <Icon n={off.has(r.key) ? 'plus' : 'x'} />
              </button>
            </li>
          ))}
        </ul>
      </section>
    ) : null;
  return (
    <div className="kit two">
      <div className="bill">
        {part(k === 'facade' ? 'التكسية' : 'التشطيب', base)}
        {part('التجهيز', pieces)}
      </div>
      <aside className="sum">
        <h2>{SPACES[k].n}</h2>
        <label className="area">
          <span>
            {k === 'facade' ? 'مساحة الواجهة' : 'المساحة'} <b>{fmt(m)} م²</b>
          </span>
          <input
            type="range"
            min={lo}
            max={hi}
            step={hi > 100 ? 5 : 1}
            value={m}
            aria-valuetext={`${fmt(m)} متر مربع`}
            onChange={(e) => {
              setM(Number(e.target.value));
              setOwn({});
            }}
          />
        </label>
        {have.length ? (
          <>
            <dl>
              <div>
                <dt>{have.length < live.length ? `الموجود هسه، ${nItems(have.length)} من ${live.length}` : nItems(have.length)}</dt>
                <dd>{fmt(sum)}</dd>
              </div>
              <div>
                <dt>توصيل {nShops(shops.length)}</dt>
                <dd>{fee ? fmt(fee) : 'مجاني'}</dd>
              </div>
            </dl>
            <p className="tot">
              <Price n={sum + fee} />
            </p>
            <button
              type="button"
              className="btn y wide"
              onClick={() => {
                for (const r of have) add(r.x.id, q(r), true);
                toast(`${nItems(have.length)} صارت بالسلة`, { label: 'افتح السلة', run: () => router.push('/cart/') });
              }}
            >
              <Icon n="cart" />
              {have.length < live.length ? 'أضف الموجود للسلة' : 'أضف القائمة للسلة'}
            </button>
          </>
        ) : (
          <dl>
            <div>
              <dt>القائمة</dt>
              <dd>{nItems(live.length)}</dd>
            </div>
          </dl>
        )}
        <Link
          className={`btn wide${have.length ? '' : ' y'}`}
          href="/quote/?new=1"
          onClick={() => ask({ sector: SECTORS.find((x) => x.l.includes(k))!.k, space: k, size: m, lines: live.map((r) => asLine(r.x, q(r))) })}
        >
          خلي المحلات تسعّرها
        </Link>
        <p className="note">حساب تقريبي بهدر 10% وارتفاع 3 متر{have.length ? '، من أرخص محل عنده المادة' : ''}. غيّر أي كمية، أو شيل اللي ما تحتاجه.</p>
      </aside>
    </div>
  );
}

/** صفحة القطاع */
export function SectorPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const { cat, cfg } = useMall();
  const kq = sp.get('k');
  const on: SectorKey = isSector(kq) ? kq : 'home';
  const s = SECTORS.find((x) => x.k === on)!;
  const places = s.l.filter(hasKit);
  const sq = sp.get('s') as SpaceKey | null;
  const at = sq && places.includes(sq) ? sq : places[0]!;
  /* ينحفظ حتى ينختار وحده بصفحة الطلب */
  useEffect(() => void store.set('zm_sector', on), [on]);
  const items = useMemo(() => {
    const l = uniq(
      cat,
      cat.items.filter((x) => sectorsOf(x, inSpace).includes(on)),
    );
    /* اللي تخص هذا القطاع وحده أول، ومن كل قسم بالدور */
    const turn = (only: boolean): Offer[] => {
      const by = new Map<string, Offer[]>();
      for (const x of l) if ((sectorsOf(x, inSpace).length === 1) === only) by.set(x.d, [...(by.get(x.d) ?? []), x]);
      return Array.from({ length: 8 }, (_, i) => [...by.values()].map((r) => r[i]))
        .flat()
        .filter((x): x is Offer => !!x);
    };
    return { n: l.length, l: [...turn(true), ...turn(false)].slice(0, 8) };
  }, [cat, on]);
  const shops = useMemo(
    () =>
      cat.shops
        .map((x) => ({ x, n: x.items.filter((i) => sectorsOf(i, inSpace).length === 1 && sectorsOf(i, inSpace)[0] === on).length / Math.max(1, x.items.length) }))
        .filter((r) => r.n > 0.15)
        .sort((a, b) => b.n - a.n)
        .slice(0, 8)
        .map((r) => r.x),
    [cat, on],
  );
  const rooms = ROOMS.filter((r) => r.s === on).map((r) => r.k);
  const go = (k: SectorKey, p?: SpaceKey): void => router.replace(`/sector/?k=${k}${p ? `&s=${p}` : ''}`, { scroll: false });
  return (
    <div className="secpage">
      <header className="mh">
        <h1>{cfg.sectors[on].n}</h1>
        <p>{cfg.sectors[on].t}</p>
      </header>
      <Doors on={on} set={(k) => go(k)} eager />
      <section aria-labelledby="kt">
        <header className="hd">
          <h2 id="kt">قائمة تجهيز {SPACES[at].n}</h2>
          <div className="line" role="group" aria-label="المكان">
            {places.map((p) => (
              <button type="button" key={p} aria-pressed={p === at} onClick={() => go(on, p)}>
                {SPACES[p].n}
              </button>
            ))}
          </div>
        </header>
        <KitList k={at} />
      </section>
      <Rooms head only={rooms} first={rooms[0]} key={on} />
      {items.n ? (
        <section className="near">
          <h2>
            <Link href={`/market/?sc=${on}`}>
              من السوق <small>{cnt(items.n, 'مادة وحدة', 'مادتين', 'مواد', 'مادة')}</small>
            </Link>
          </h2>
          <Grid l={items.l} />
          {items.n > items.l.length ? (
            <Link className="btn k more" href={`/market/?sc=${on}`}>
              شوف الكل
            </Link>
          ) : null}
        </section>
      ) : null}
      {shops.length > 2 ? (
        <section className="nbr" aria-labelledby="ns">
          <header className="hd">
            <h2 id="ns">محلات تخصها</h2>
          </header>
          <Fronts l={shops} />
        </section>
      ) : null}
    </div>
  );
}
