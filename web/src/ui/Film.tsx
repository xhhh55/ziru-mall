'use client';
// من هيكل لبيت: غرفة وحدة تنبني ويا النزول، والحساب يمشي وياها. كل كادر رندر حقيقي
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import raw from '@/data/build.json';
import { asset, fmt, nItems, qty, still } from '@/lib/base';
import { kind, sold } from '@/lib/catalog';
import { add, ask, toast, useMall } from '@/lib/engine';
import { asLine } from '@/lib/quotes';
import type { Offer } from '@/lib/types';
import { Icon } from './Icon';

const N = 96;
/** الغرفة خلصت */
const END = 0.955;
interface Line {
  x: Offer;
  q: number;
  /** أي لحظة تنزل */
  t: number;
}
const frame = (v: string, i: number): string => asset(`img/b/${v}${String(i).padStart(2, '0')}.webp`);
/** أول وآخر كادر، بعدها النص، بعدها الباقي: أي نقطة بالنزول إلها صورة قريبة من البداية */
const ORDER = [16, 8, 4, 2, 1].flatMap((s) => Array.from({ length: Math.ceil(N / s) }, (_, i) => i * s)).concat(N - 1);
const QUEUE = [0, N - 1, ...new Set(ORDER)];

/** قبل وبعد: نفس الغرفة هيكل وكاملة، والزبون يسحب بينهن */
function Wipe() {
  const [c, setC] = useState(0.5);
  return (
    <div className="wipe" style={{ '--c': c } as CSSProperties}>
      <picture>
        <source media="(max-width: 900px)" srcSet={frame('t', 0)} />
        <img src={frame('w', 0)} alt="" />
      </picture>
      <i />
      <span>هيكل</span>
      <span>بيت</span>
      <input type="range" min={0} max={100} value={Math.round(c * 100)} aria-label="قارن قبل وبعد" onChange={(e) => setC(Number(e.target.value) / 100)} />
    </div>
  );
}

export function Film() {
  const { cat } = useMall();
  const root = useRef<HTMLElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [t, setT] = useState(0);
  const [flat, setFlat] = useState(false);
  const stages = useMemo(
    () =>
      raw.map((s, k) => {
        const end = raw[k + 1]?.t ?? END;
        const l = (s.l as [string, string, number][]).flatMap(([id, im, q], i, all): Line[] => {
          const x = cat.byId.get(id) ?? kind(cat, im);
          return x ? [{ x, q, t: s.t + ((end - s.t) * (i + 0.35)) / all.length }] : [];
        });
        return { ...s, l };
      }),
    [cat],
  );
  const all = stages.flatMap((s) => s.l);
  /* مواد بعدها ما عند أي محل: القائمة تبقى كاملة بكمياتها، والسعر يجي من المحلات */
  const full = all.every((l) => sold(l.x));
  const got = all.filter((l) => l.t <= t);
  const sum = got.reduce((a, l) => a + Math.round(l.x.p * l.q), 0);
  const now = stages.reduce((a, s, i) => (s.t <= t ? i : a), 0);
  const done = t >= END;

  useEffect(() => {
    const el = root.current;
    const c = cv.current;
    const g = c?.getContext('2d');
    if (!el || !c || !g) return;
    const quiet = still();
    setFlat(quiet);
    const lite = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const mq = matchMedia('(max-width: 900px)');
    let pics: (HTMLImageElement | undefined)[] = [];
    let on = true;
    let near = false;
    let cur = 0;
    let shown = -1;
    let raf = 0;
    let run = 0;
    const goal = (): number => {
      if (quiet) return 1;
      const r = el.getBoundingClientRect();
      const stage = el.firstElementChild as HTMLElement;
      const top = parseFloat(getComputedStyle(stage).top) || 0;
      return Math.max(0, Math.min(1, (top - r.top) / Math.max(1, r.height - stage.offsetHeight)));
    };
    const draw = (): void => {
      const i = Math.round(cur * (N - 1));
      let best: HTMLImageElement | undefined;
      for (let d = 0; d < N && !best; d++) best = [pics[i - d], pics[i + d]].find((p) => p?.complete && p.naturalWidth > 0);
      const at = best ? pics.indexOf(best) : -1;
      if (!best || at === shown) return;
      shown = at;
      if (c.width !== best.naturalWidth) {
        c.width = best.naturalWidth;
        c.height = best.naturalHeight;
      }
      g.drawImage(best, 0, 0);
    };
    const tick = (): void => {
      const to = goal();
      cur += (to - cur) * 0.2;
      if (Math.abs(to - cur) < 0.0015) cur = to;
      draw();
      setT(Math.round(cur * 200) / 200);
      raf = cur === to ? 0 : requestAnimationFrame(tick);
    };
    const wake = (): void => {
      if (near && !raf) raf = requestAnimationFrame(tick);
    };
    const load = (): void => {
      const mine = ++run;
      const v = mq.matches ? 't' : 'w';
      pics = [];
      shown = -1;
      const list = quiet ? [N - 1] : lite ? QUEUE.filter((i) => i % 4 === 0 || i === N - 1) : [...QUEUE];
      const next = (): void => {
        const i = list.shift();
        if (i === undefined || !on || mine !== run) return;
        const im = new Image();
        const go = (): void => {
          if (!on || mine !== run) return;
          wake();
          if (!raf) draw();
          next();
        };
        im.onload = go;
        im.onerror = go;
        im.decoding = 'async';
        im.src = frame(v, i);
        pics[i] = im;
      };
      for (let k = 0; k < 6; k++) next();
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        near = true;
        load();
        wake();
      },
      { rootMargin: '1400px' },
    );
    io.observe(el);
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', wake);
    const swap = (): void => {
      if (near) load();
    };
    mq.addEventListener('change', swap);
    return () => {
      on = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      removeEventListener('scroll', wake);
      removeEventListener('resize', wake);
      mq.removeEventListener('change', swap);
    };
  }, []);

  const jump = (to: number): void => {
    const el = root.current;
    const stage = el?.firstElementChild as HTMLElement | null;
    if (!el || !stage || flat) return;
    const top = parseFloat(getComputedStyle(stage).top) || 0;
    scrollTo({ top: scrollY + el.getBoundingClientRect().top - top + to * (el.offsetHeight - stage.offsetHeight), behavior: 'smooth' });
  };
  const whole = (): void => {
    for (const l of all) add(l.x.id, l.q, true);
    toast('الغرفة كلها صارت بالسلة', { label: 'افتح السلة', run: () => location.assign(asset('cart/')) });
  };

  return (
    <section className="film" ref={root} aria-labelledby="fl" data-now={done ? 'end' : now} data-flat={flat || undefined}>
      <div className="stage">
        <div className="see" role="group" aria-label="غرفة تتحول من طابوق وصب إلى صالة كاملة بأرضيتها وصبغها وأثاثها">
          <canvas ref={cv} role="img" aria-label="الغرفة بهذي المرحلة" width={1280} height={960} />
          <div className="rail" aria-hidden="true">
            {stages.map((s, i) => {
              const end = stages[i + 1]?.t ?? END;
              return <i key={s.n} style={{ '--p': Math.max(0, Math.min(1, (t - s.t) / (end - s.t))) } as CSSProperties} />;
            })}
          </div>
          {done ? (
            <Wipe />
          ) : (
            <p className="big3" aria-hidden="true">
              <b key={now}>{stages[now]?.n}</b>
              {full ? <span>{fmt(sum)} د.ع لحد هسه</span> : null}
            </p>
          )}
        </div>
        <div className="due">
          <header>
            <h2 id="fl">من هيكل لبيت</h2>
            <p>{full ? 'غرفة 4×5 أمتار. كل مادة بيها من محلات المول وبسعرها.' : 'غرفة 4×5 أمتار، وكل مادة دخلت بيها بكميتها.'}</p>
          </header>
          <ol>
            {stages.map((s, i) => {
              const mine = s.l.filter((l) => l.t <= t);
              return (
                <li key={s.n} data-on={i === now || undefined} data-past={i < now || undefined}>
                  <button type="button" aria-current={i === now ? 'step' : undefined} onClick={() => jump(i === stages.length - 1 ? 1 : s.t + (stages[i + 1]!.t - s.t) * 0.9)}>
                    <b>{s.n}</b>
                    {full && mine.length ? <span>{fmt(mine.reduce((a, l) => a + Math.round(l.x.p * l.q), 0))}</span> : null}
                  </button>
                  {i === now && !done ? (
                    <div>
                      <p>{s.s}</p>
                      <ul>
                        {mine.map((l) => (
                          <li key={l.x.id}>
                            {sold(l.x) ? <Link href={`/product/?id=${l.x.id}`}>{l.x.n}</Link> : <b>{l.x.n}</b>}
                            {l.q > 1 ? <small>{qty(l.q, l.x.u)}</small> : null}
                            {sold(l.x) ? <span>{fmt(Math.round(l.x.p * l.q))}</span> : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
          <footer data-done={done || undefined}>
            <p>
              <small>{!full ? 'مواد الغرفة كلها' : done ? 'الغرفة كاملة' : 'لحد هسه'}</small>
              <span>
                {full ? (
                  <>
                    <b>{fmt(sum)}</b> د.ع
                  </>
                ) : (
                  <b>{nItems(all.length)}</b>
                )}
              </span>
            </p>
            {full ? (
              <button type="button" className="btn y" disabled={!done} onClick={whole}>
                <Icon n="cart" />
                ضيف الغرفة للسلة
              </button>
            ) : (
              <Link className="btn y" href="/quote/?new=1" onClick={() => ask({ sector: 'home', space: 'living', size: 20, lines: all.map((l) => asLine(l.x, l.q)) })}>
                خلي المحلات تسعّرها
              </Link>
            )}
            <a className="btn" href={asset('studio.html')}>
              <Icon n="cam" />
              سوّيها بغرفتك
            </a>
          </footer>
        </div>
      </div>
    </section>
  );
}
