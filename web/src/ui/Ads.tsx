'use client';
// شاشة الإعلانات: فيديو لحد دقيقة، رسوم متحركة، وصور ثابتة
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { MAX_AD, STILL_AD } from '@/lib/ads';
import { asset, still } from '@/lib/base';
import { height } from '@/lib/catalog';
import { useMall } from '@/lib/engine';
import { spots } from '@/lib/rooms';
import type { Ad } from '@/lib/types';
import { Pic } from './bits';
import { Icon } from './Icon';
import { Dots, RoomPic, useTall } from './Room';

/** الاستوديو صفحة برّا التطبيق، فرابطه عادي */
const Go = ({ href, ...p }: { href: string } & Omit<ComponentProps<'a'>, 'href'>) => (href.endsWith('.html') ? <a href={asset(href)} {...p} /> : <Link href={href} {...p} />);

/** قطع حقيقية تنزل وحدة ورا الثانية */
function Motion({ a }: { a: Ad }) {
  const h = a.pieces.map((im) => height({ id: '', n: '', d: 'cafe', p: 0, u: '', im, ph: null }) ?? 90);
  const top = Math.max(1, ...h);
  return (
    <div className="motion" aria-hidden="true">
      {a.pieces.map((im, i) => (
        <span key={im} style={{ '--i': i, '--h': Math.max(0.34, h[i]! / top) } as React.CSSProperties}>
          <Pic x={{ im, ph: null }} big eager />
        </span>
      ))}
    </div>
  );
}

/** غرفة تملي الشاشة، ونقاطها تبقى فوگ قطعها مهما انگصت الصورة */
function Fitted({ k, eager, hold, ready }: { k: string; eager: boolean; hold: (v: boolean) => void; ready: () => void }) {
  const { cat } = useMall();
  const tall = useTall();
  const [on, setOn] = useState('');
  /* النقاط ما تطلع قبل صورتها، حتى ما تبقى طايرة على خلفية فارغة بالنت الضعيف */
  const [seen, setSeen] = useState(false);
  const got = useCallback(() => {
    setSeen(true);
    ready();
  }, [ready]);
  /* بالموبايل حواف الصورة تنگص، ونقطة ما تنشاف ما تنعرض */
  const l = useMemo(() => spots(cat, k, tall ? 't' : 'h').filter((s) => !s.area && (!tall || Math.abs(s.at[0] - 0.5) < 0.33)), [cat, k, tall]);
  useEffect(() => hold(!!on), [on, hold]);
  return (
    <div className="rfit">
      <figure>
        <RoomPic k={k} wide="h" eager={eager} ready={got} />
        {seen ? <Dots l={l} on={on} set={setOn} /> : null}
      </figure>
    </div>
  );
}

const picOf = (a: Ad): string | null | undefined => (a.kind === 'image' ? a.src : a.kind === 'video' ? a.poster : null);

function Pict({ a, first, ready }: { a: Ad; first?: boolean; ready: () => void }) {
  const src = picOf(a);
  const got = useCallback(
    (im: HTMLImageElement | null) => {
      if (im?.complete && im.naturalWidth) ready();
    },
    [ready],
  );
  if (a.room) return <RoomPic k={a.room} wide="h" eager ready={ready} />;
  if (!src) return null;
  return (
    <picture>
      {a.tall ? <source media="(max-width: 640px)" srcSet={a.tall} width={1080} height={1440} /> : null}
      <img ref={got} src={src} alt="" width={1920} height={1080} fetchPriority={first ? 'high' : 'auto'} onLoad={ready} onError={ready} />
    </picture>
  );
}

export function Ads() {
  const { ads } = useMall();
  /* كل إعلان موقوف من اللوحة: القسم يختفي */
  return ads.length ? <Screen ads={ads} /> : null;
}
function Screen({ ads }: { ads: Ad[] }) {
  const [at, setAt] = useState(0);
  const [on, setOn] = useState(true);
  /** بطاقة قطعة مفتوحة: الإعلان ينتظر */
  const hold = useRef(false);
  const wait = useCallback((v: boolean) => void (hold.current = v), []);
  /** الفيديو ينشاف بس بعد ما تمشي لقطاته. لحد هذاك الوقت الصورة هي اللي تنشاف */
  const [live, setLive] = useState(false);
  /** أي قص من الفيديو: عريض أو طولي. فارغ يعني الجهاز يوفّر بالنت أو يوقّف الحركة */
  const [film, setFilm] = useState<'' | 'w' | 't'>('');
  const vid = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLElement>(null);
  const root = useRef<HTMLElement>(null);
  const seen = useRef(true);
  const a = ads[at % ads.length]!;
  const next = ads[(at + 1) % ads.length]!;
  /** الصور اللي نزلت. الإعلان الجاي ما يجي قبل صورته */
  const have = useRef(new Set<string>());
  const [warm, setWarm] = useState('');
  const here = useCallback(() => {
    have.current.add(a.id);
    setWarm(a.id);
  }, [a.id]);
  const there = useCallback(() => void have.current.add(next.id), [next.id]);
  const go = useCallback((n: number) => setAt((v) => (v + n + ads.length) % ads.length), [ads.length]);

  useEffect(() => {
    if (still()) setOn(false);
    else if (!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) setFilm(matchMedia('(max-width: 640px)').matches ? 't' : 'w');
    const io = new IntersectionObserver(([e]) => (seen.current = !!e?.isIntersecting), { threshold: 0.25 });
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    let t = 0;
    let raf = 0;
    let last = performance.now();
    /* الآيفون بوضع توفير الطاقة يرفض التشغيل وحده: نطلبه مرة، وإذا رفض تبقى الصورة بوقتها */
    let can = true;
    let asked = false;
    /* بلا صورة ما ننتظر، وأطول انتظار 15 ثانية */
    let late = 0;
    const nextOk = (dt: number): boolean => (!next.room && !picOf(next) ? true : have.current.has(next.id) || (late += dt) > 15);
    setLive(false);
    const v = vid.current;
    const tick = (now: number): void => {
      const run = on && seen.current && !document.hidden && !hold.current;
      let p = 0;
      if (v && can && run && v.paused && !v.ended && !asked) {
        asked = true;
        v.play().then(
          () => (asked = false),
          (e: unknown) => {
            asked = false;
            if ((e as DOMException).name !== 'AbortError') can = false;
          },
        );
      }
      if (v && !run && !v.paused) v.pause();
      if (v && can && v.currentTime > 0) {
        if (v.readyState > 1) setLive(true);
        /* الإعلان يوگف على الدقيقة حتى لو الفيديو أطول */
        const len = Math.min(MAX_AD, v.duration || MAX_AD);
        p = v.currentTime / len;
        if ((v.ended || v.currentTime >= len) && nextOk((now - last) / 1000)) return go(1);
      } else {
        if (run) t += (now - last) / 1000;
        p = v && can ? 0 : t / STILL_AD;
        if (t >= STILL_AD && nextOk((now - last) / 1000)) return go(1);
        p = Math.min(1, p);
      }
      last = now;
      bar.current?.style.setProperty('--p', String(p));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [at, on, go, a.id, film, next]);

  const ink = a.ink ?? (a.kind === 'motion' ? 'w' : 'k');
  return (
    <section className="ads" ref={root} data-ink={ink} data-plate={(!a.ink && a.kind !== 'motion') || undefined} aria-roledescription="عارض" aria-label="إعلانات المول">
      <div className="screen" key={a.id} data-kind={a.kind} data-room={a.room}>
        {a.room ? <Fitted k={a.room} eager={!at} hold={wait} ready={here} /> : picOf(a) ? <Pict a={a} first={!at} ready={here} /> : <Motion a={a} />}
        {a.kind === 'video' && a.src && film ? (
          <video ref={vid} src={film === 't' && a.tallSrc ? a.tallSrc : a.src} data-live={live || undefined} muted playsInline preload="auto" aria-hidden="true" tabIndex={-1} />
        ) : null}
        {a.room ? null : <Go className="hit" href={a.href} tabIndex={-1} aria-hidden="true" />}
      </div>
      {/* اللي بعده ينزل بهدوء، بعد ما تخلص صورة هذا */}
      {on && ads.length > 1 && (warm === a.id || (!a.room && !picOf(a))) ? (
        <div className="soon" key={`n${next.id}`} aria-hidden="true">
          <Pict a={next} ready={there} />
        </div>
      ) : null}
      <div className="adt" key={a.id + at}>
        <h2>{a.title}</h2>
        {a.shop ? <p>إعلان من {a.shop}</p> : a.say ? <p>{a.say}</p> : null}
        <Go className="btn y big" href={a.href}>
          {a.cta}
        </Go>
      </div>
      <div className="adc">
        {ads.map((x, i) => (
          <button type="button" key={x.id} aria-label={`إعلان ${i + 1}: ${x.title}`} aria-current={i === at % ads.length || undefined} onClick={() => setAt(i)}>
            <i ref={i === at % ads.length ? bar : undefined} />
          </button>
        ))}
        <button type="button" className="pp" aria-label={on ? 'وقّف الإعلانات' : 'شغّل الإعلانات'} onClick={() => setOn(!on)}>
          <Icon n={on ? 'pause' : 'play'} />
        </button>
      </div>
    </section>
  );
}
