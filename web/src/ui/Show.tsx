'use client';
// كلمة القسم بعرض الشاشة، وقطعته تدور گدامها، وكل معلومة مربوطة بخط على القطعة نفسها
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import walls from '@/data/walls.json';
import { asset, fmt, still } from '@/lib/base';
import { canTurn, height, photo, place } from '@/lib/catalog';
import { add, useMall } from '@/lib/engine';
import { gpu } from '@/lib/gpu';
import type { Act, Frame, Stage } from '@/lib/stage';
import type { DeptKey, Offer } from '@/lib/types';
import { Icon } from './Icon';

const HOLD = 7000;
/** القسم، كلمته، والقطعة اللي تمثّله. إذا المحل شالها ناخذ أول قطعة مجسمة تنطبق عليها الكلمة */
const CAST: { g: string; w: string; id: string; im: string; d: DeptKey[]; tiles?: string[] }[] = [
  { g: 'power', w: 'إنارة', id: 's3p18', im: 'chand2', d: ['light'] },
  { g: 'home', w: 'أثاث', id: 's9p66', im: 'sofa7', d: ['decor', 'kids'] },
  { g: 'open', w: 'أبواب', id: 's6p0', im: 'door', d: [] },
  { g: 'surface', w: 'كاشي', id: 's1p9', im: 'glaze', d: [], tiles: ['glaze', 'marble_green', 'terrazzo', 'marble_carrara'] },
  { g: 'yard', w: 'حدائق', id: 's10p1', im: 'outset', d: ['out', 'plants'] },
  { g: 'water', w: 'حمامات', id: 's5p8', im: 'vanity', d: ['bath'] },
  { g: 'pro', w: 'مشاريع', id: 's15p5', im: 'barber2', d: ['cafe', 'shopfit', 'office', 'salon', 'gym'] },
  { g: 'air', w: 'تبريد', id: 's11p0', im: 'ac', d: ['cool'] },
  { g: 'base', w: 'عدد', id: 's4p17', im: 'toolch', d: ['tools'] },
];
interface Scene1 {
  g: string;
  w: string;
  x: Offer;
  act: Act | null;
}
const act = (x: Offer, tiles?: string[]): Act | null => {
  if (tiles) return { key: x.id, url: null, tiles: tiles.map((t) => asset(`img/x/${t}.webp`)), at: 'floor', yaw: -0.62, lamp: false };
  if (!canTurn(x)) return null;
  return { key: x.id, url: asset(`img/m/${x.im}.glb`), tiles: [], at: place(x), yaw: ((walls.yaw[x.im as keyof typeof walls.yaw] ?? 0) * Math.PI) / 180, lamp: x.im! in walls.night };
};

export function Show() {
  const { cat, mode } = useMall();
  const list = useMemo(
    () =>
      CAST.flatMap(({ g, w, id, im, d, tiles }): Scene1[] => {
        const live = cat.items.filter((y) => y.st !== 0 && !y.ph);
        const x = cat.byId.get(id) ?? live.find((y) => y.im === im) ?? live.find((y) => d.includes(y.d) && canTurn(y));
        return x ? [{ g, w, x, act: act(x, x.ph ? undefined : tiles) }] : [];
      }),
    [cat],
  );
  const [at, setAt] = useState(0);
  const [was, setWas] = useState<number | null>(null);
  const [on, setOn] = useState(true);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [flat, setFlat] = useState(false);
  const [up, setUp] = useState(false);
  const [fits, setFits] = useState<CSSProperties[]>([]);
  const root = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const lines = useRef<(SVGPathElement | null)[]>([]);
  const marks = useRef<(SVGCircleElement | null)[]>([]);
  const ruler = useRef<SVGPathElement>(null);
  const tall = useRef<HTMLParagraphElement>(null);
  const ends = useRef<{ x: number; y: number; in: number }[]>([]);
  const dir = useRef(1);
  const n = list.length;
  const has = n > 0;
  const s = list[at % Math.max(1, n)];

  const go = useCallback(
    (i: number, d?: number) => {
      const to = (i + n) % n;
      if (to === at) return;
      dir.current = d ?? (to > at ? 1 : -1);
      setWas(at);
      setAt(to);
    },
    [at, n],
  );
  useEffect(() => {
    if (still()) setOn(false);
    const a = new IntersectionObserver(([e]) => e?.isIntersecting && setNear(true), { rootMargin: '900px' });
    const b = new IntersectionObserver(([e]) => setSeen(!!e?.isIntersecting), { threshold: 0.15 });
    if (root.current) {
      a.observe(root.current);
      b.observe(root.current);
    }
    return () => {
      a.disconnect();
      b.disconnect();
    };
  }, [has]);

  /* الكلمة تاخذ أكبر حجم يوسعها المسرح، ونهاية كل خط يم مكان الكلام. تنحسب مرة لكل مقاس شاشة */
  const measure = useCallback(() => {
    const el = root.current;
    const h = host.current;
    const c = document.createElement('canvas').getContext('2d');
    if (!el || !h || !c) return;
    const r = el.getBoundingClientRect();
    const slim = r.width < 760;
    ends.current = [...el.querySelectorAll('[data-pin]')].map((e) => {
      const b = e.getBoundingClientRect();
      if (slim) return { x: b.left + b.width / 2 - r.left, y: b.top - 8 - r.top, in: 0 };
      const left = b.left + b.width / 2 < r.left + r.width / 2;
      return { x: (left ? b.right + 12 : b.left - 12) - r.left, y: b.top + b.height / 2 - r.top, in: left ? 1 : -1 };
    });
    c.font = `800 200px ${getComputedStyle(el).fontFamily}`;
    c.direction = 'rtl';
    const W = h.clientWidth * (slim ? 0.9 : 0.88);
    const under = parseFloat(getComputedStyle(h).getPropertyValue('--under')) || 0;
    const H = h.clientHeight - under;
    const T = H * (slim ? 0.38 : 0.46);
    setFits(
      list.map(({ w }) => {
        const m = c.measureText(w);
        const wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
        const high = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
        const k = Math.min(W / wide, T / high);
        const pad = 6;
        /* أسفل الكلمة ثابت، حتى القطعة تغطي نفس الشوية من كل كلمة */
        const top = H * (slim ? 0.05 : 0.04) + (T - high * k) * (slim ? 0.6 : 0.8);
        return {
          fontSize: 200 * k,
          top: top - pad,
          height: high * k + pad * 2,
          '--y': `${pad - (100 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 - m.actualBoundingBoxAscent) * k}px`,
          '--h': `${high * k + pad * 2}px`,
        } as CSSProperties;
      }),
    );
  }, [list]);
  const each = useCallback((f: Frame) => {
    root.current?.toggleAttribute('data-calm', f.calm);
    lines.current.forEach((l, i) => {
      const d = f.dots[i];
      const e = ends.current[i];
      const m = marks.current[i];
      if (!m || !l) return;
      l.toggleAttribute('data-off', !d?.on);
      m.toggleAttribute('data-off', !d?.on);
      if (!d || !e) return;
      const bx = e.x + e.in * Math.min(46, Math.abs(d.x - e.x) * 0.3);
      const by = e.in ? e.y : e.y - 26;
      l.setAttribute('d', `M${e.x.toFixed(1)} ${e.y.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}L${d.x.toFixed(1)} ${d.y.toFixed(1)}`);
      m.setAttribute('cx', d.x.toFixed(1));
      m.setAttribute('cy', d.y.toFixed(1));
    });
    ruler.current?.setAttribute('d', `M${f.side - 6} ${f.top}h12M${f.side} ${f.top}V${f.foot}M${f.side - 6} ${f.foot}h12`);
    if (tall.current) tall.current.style.transform = `translate(${f.side + 14}px,${f.top + (f.foot - f.top) * 0.86}px) translateY(-50%)`;
  }, []);

  useEffect(() => {
    if (!near || !host.current) return;
    /* جهاز بلا WebGL: الصورة تاخذ مكان المجسم */
    if (!gpu()) {
      setFlat(true);
      return;
    }
    let live = true;
    void import('@/lib/stage').then(
      ({ Stage: S }) => {
        if (!live || !host.current) return;
        try {
          stage.current = new S(host.current, each);
          setUp(true);
        } catch {
          setFlat(true);
        }
      },
      () => live && setFlat(true),
    );
    return () => {
      live = false;
      stage.current?.end();
      stage.current = null;
      setUp(false);
    };
  }, [near, each, has]);

  useEffect(() => {
    if (!s) return;
    root.current?.removeAttribute('data-calm');
    measure();
    const st = stage.current;
    if (!up || !st || !s.act) return;
    const next = list[(at + 1) % n]?.act;
    void st.show(s.act, dir.current).then(
      () => next && st.ready(next).catch(() => undefined),
      () => undefined,
    );
  }, [up, s, at, list, n, measure]);
  useEffect(() => {
    stage.current?.play(seen && up);
  }, [seen, up]);
  useEffect(() => {
    let ok = true;
    void document.fonts.ready.then(() => ok && measure());
    const o = new ResizeObserver(() => measure());
    if (host.current) o.observe(host.current);
    return () => {
      ok = false;
      o.disconnect();
    };
  }, [measure]);

  const grab = useRef<{ x: number; far: number } | null>(null);
  /* لحد ما توصل البضاعة المكان محجوز، حتى الصفحة ما تنزل وتصعد */
  if (!s) return mode === 'wait' && !cat.items.length ? <section className="show" ref={root} aria-hidden="true" /> : null;
  const h = height(s.x);
  const old = was === null ? null : list[was];
  return (
    <section
      className="show"
      ref={root}
      data-g={s.g}
      data-run={(on && seen) || undefined}
      data-lamp={s.act?.lamp || undefined}
      data-flat={flat || undefined}
      aria-label="قطعة من كل قسم"
      aria-roledescription="عارض"
      onKeyDown={(e) => {
        if (e.target instanceof HTMLInputElement) return;
        if (e.key === 'ArrowLeft') go(at + 1, 1);
        else if (e.key === 'ArrowRight') go(at - 1, -1);
      }}
    >
      <h2 className="word3" aria-live="polite">
        {old ? (
          <span key={`o${was}`} data-out aria-hidden="true" style={fits[was!]}>
            <b>{old.w}</b>
          </span>
        ) : null}
        <span key={at} data-in={old ? '' : undefined} data-set={fits[at] ? '' : undefined} style={fits[at]}>
          <b>{s.w}</b>
        </span>
      </h2>
      <div
        className="host"
        ref={host}
        onPointerDown={(e) => {
          grab.current = { x: e.clientX, far: 0 };
          e.currentTarget.setPointerCapture(e.pointerId);
          stage.current?.hold(true);
        }}
        onPointerMove={(e) => {
          if (!grab.current) return;
          const d = e.clientX - grab.current.x;
          grab.current = { x: e.clientX, far: grab.current.far + Math.abs(d) };
          stage.current?.turn(d * 0.0095);
        }}
        onPointerUp={() => {
          grab.current = null;
          stage.current?.hold(false);
        }}
        onPointerCancel={() => {
          grab.current = null;
          stage.current?.hold(false);
        }}
      >
        {flat || !s.act ? <img className="cut" key={s.x.id} src={photo(s.x)} alt="" /> : null}
      </div>
      {flat ? null : (
        <svg className="lines" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <g key={i} style={{ '--i': i } as CSSProperties}>
              <path pathLength={1} ref={(e) => void (lines.current[i] = e)} />
              <circle r={5} ref={(e) => void (marks.current[i] = e)} />
            </g>
          ))}
          {h ? <path className="rule" ref={ruler} /> : null}
        </svg>
      )}
      <div className="says" key={s.x.id}>
        <Link className="p1" data-pin href={`/product/?id=${s.x.id}`}>
          <small>المنتج</small>
          <b>{s.x.n}</b>
        </Link>
        <p className="p2" data-pin>
          <small>السعر</small>
          <b>{fmt(s.x.p)}</b>
          <span>د.ع / {s.x.u}</span>
        </p>
        <Link className="p3" data-pin href={`/store/?id=${s.x.shop.id}`}>
          <small>المحل</small>
          <b>{s.x.shop.name}</b>
          <span>{s.x.shop.area}</span>
        </Link>
      </div>
      {h && !flat ? (
        <p className="tall3" ref={tall} key={`h${s.x.id}`}>
          {h} سم
        </p>
      ) : null}
      <div className="buy3">
        <button type="button" className="btn y" disabled={s.x.st === 0} onClick={() => add(s.x.id, 1)}>
          <Icon n="cart" />
          أضف للسلة
        </button>
        <Link className="btn" href={`/product/?id=${s.x.id}`}>
          افتح المنتج
        </Link>
      </div>
      {n > 1 ? (
        <div className="deck">
          <button type="button" className="pp" aria-label={on ? 'وقّف العرض' : 'شغّل العرض'} onClick={() => setOn(!on)}>
            <svg viewBox="0 0 52 52" aria-hidden="true">
              <circle cx={26} cy={26} r={25} />
              <circle key={at} className="ring" cx={26} cy={26} r={25} pathLength={1} style={{ animationDuration: `${HOLD}ms` }} onAnimationEnd={() => go(at + 1, 1)} />
            </svg>
            <Icon n={on ? 'pause' : 'play'} />
          </button>
          <button type="button" aria-label="القطعة اللي قبلها" onClick={() => go(at - 1, -1)}>
            <Icon n="next" />
          </button>
          <button type="button" className="flip" data-next aria-label="القطعة اللي بعدها" onClick={() => go(at + 1, 1)}>
            <Icon n="next" />
          </button>
          <p className="count">
            {at + 1} / {n}
          </p>
        </div>
      ) : null}
    </section>
  );
}
