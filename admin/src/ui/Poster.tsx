'use client';
// اللي يعلّگه المحل: رابطه، لافتة بباركود، وملصقات الأسعار للرف
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import logo from '@/data/logo.json';
import { asset, fmt } from '@/lib/base';
import { scan } from '@/lib/qr';
import { fail, toast, useAct } from '~/lib/app';
import { save, type Product } from '~/lib/data';
import { rpc } from '~/lib/db';
import { Btn, copy, Sheet } from './kit';
import { Icon } from './Icon';

const link = (p: string): string => new URL(asset(p), location.origin).href;
export const shopUrl = (id: string): string => link(`store/?id=${encodeURIComponent(id)}`);
const short = (u: string): string => u.replace(/^https?:\/\//, '');

/** نسخة الطباعة برّا الورقة الجانبية: المتصفح ما يطبّق مقاس الصفحة على شي طايف فوگ الصفحة */
const Print = ({ children }: { children: ReactNode }) => createPortal(<div className="prn">{children}</div>, document.body);

/* ---------- اللافتة: A4 بدقة الطباعة ---------- */
const W = 2480;
const H = 3508;
const M = 190;
const K = '#111827';
async function poster(name: string, area: string, url: string): Promise<Blob> {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const fam = getComputedStyle(document.body).fontFamily;
  const font = (w: number, px: number): string => `${w} ${px}px ${fam}`;
  /* الخط البديل Arial ما موجود بالأندرويد ويطلع خطأ، بس خطنا يكون حمل */
  await Promise.allSettled([document.fonts.load(font(650, 100), name), document.fonts.load(font(450, 100), 'صوّر الكود'), document.fonts.load(font(500, 60), 'abc')]);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffe600';
  g.fillRect(0, 0, W, 1180);
  g.fillStyle = K;
  const draw = (d: string[], x: number, y: number, k: number): void => {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    for (const p of d) g.fill(new Path2D(p));
    g.restore();
  };
  const mk = 2.1;
  draw(logo.mark, W - M - logo.mw * mk, M - 20, mk);
  const wk = 74 / logo.wh;
  draw(logo.word, M, M + 48, wk);
  g.direction = 'rtl';
  g.textAlign = 'right';
  g.textBaseline = 'alphabetic';
  /* الاسم بأكبر حجم يوسع سطرين */
  const wrap = (px: number): string[] => {
    g.font = font(650, px);
    const l: string[] = [];
    for (const w of name.trim().split(/\s+/)) {
      const t = l.length ? `${l.at(-1)} ${w}` : w;
      if (l.length && g.measureText(t).width <= W - 2 * M) l[l.length - 1] = t;
      else l.push(w);
    }
    return l;
  };
  let px = 290;
  let l = wrap(px);
  while (px > 90 && (l.length > 2 || l.some((t) => g.measureText(t).width > W - 2 * M))) l = wrap((px -= 10));
  const base = 1180 - (area ? 230 : 130);
  l.forEach((t, i) => g.fillText(t, W - M, base - (l.length - 1 - i) * px * 1.16));
  if (area) {
    g.font = font(500, 88);
    g.fillText(area, W - M, 1180 - 96);
  }
  const { n, d } = await scan(url);
  const s = 1420;
  draw([d], (W - s) / 2, 1360, s / n);
  g.textAlign = 'center';
  g.font = font(650, 124);
  g.fillText('صوّر الكود بكاميرا موبايلك', W / 2, 3020);
  g.font = font(450, 80);
  g.fillText('كل بضاعتنا وأسعارها، واطلب من مكانك', W / 2, 3150);
  g.direction = 'ltr';
  g.font = font(500, 50);
  g.fillStyle = '#565d69';
  g.fillText(short(url), W / 2, H - 150);
  return new Promise((y, no) => cv.toBlob((b) => (b ? y(b) : no(new Error('png'))), 'image/png'));
}
/** تتأشر بقائمة أول يوم. إذا النت انقطع، الطباعة ما توگف */
const did = (): void => void rpc('did', { k: 'poster' }).catch(() => undefined);
function PosterSheet({ s, onClose }: { s: { id: string; name: string; area: string }; onClose: () => void }) {
  const [b, setB] = useState<{ b: Blob; u: string } | null>(null);
  const [busy, run] = useAct();
  useEffect(() => {
    let off = false;
    let u = '';
    poster(s.name, s.area, shopUrl(s.id)).then(
      (x) => {
        if (off) return;
        u = URL.createObjectURL(x);
        setB({ b: x, u });
      },
      (e: unknown) => fail(e),
    );
    return () => {
      off = true;
      URL.revokeObjectURL(u);
    };
  }, [s.id, s.name, s.area]);
  const file = b && new File([b.b], `${s.name}.png`, { type: 'image/png' });
  const can = !!file && !!navigator.canShare?.({ files: [file] });
  return (
    <Sheet
      title="لافتة المحل"
      say="ورقة A4 جاهزة للطباعة. علّگها على الجامة أو يم الكاشير."
      onClose={onClose}
      foot={
        <>
          <Btn y disabled={!b} onClick={() => { did(); window.print(); }}>
            اطبعها
          </Btn>
          <Btn className="ghost" i="save" disabled={!b} onClick={() => { did(); save(`${s.name}.png`, b!.b); }}>
            نزّلها صورة
          </Btn>
          {can ? (
            <Btn
              className="ghost"
              busy={busy}
              onClick={() =>
                void run(async () => {
                  did();
                  await navigator.share({ files: [file!] }).catch((e: unknown) => {
                    if ((e as Error).name !== 'AbortError') throw e;
                  });
                })
              }
            >
              أرسلها
            </Btn>
          ) : null}
        </>
      }
    >
      <div className="post">{b ? <img src={b.u} width={W} height={H} alt={`لافتة ${s.name}: الاسم وباركود يفتح صفحة المحل`} /> : <span aria-busy="true" />}</div>
      {b ? (
        <Print>
          <img src={b.u} alt="" />
        </Print>
      ) : null}
    </Sheet>
  );
}
/** رابط المحل: ينسخه، يرسله، ويطبعه */
export function ShopLink({ s }: { s: { id: string; name: string; area: string; live: boolean } }) {
  const [open, setOpen] = useState(false);
  const url = shopUrl(s.id);
  return (
    <>
      <section className="sec lnkbox">
      <h3>رابط المحل</h3>
      <p>
        <bdi dir="ltr">{short(url)}</bdi>
      </p>
      {s.live ? null : <small className="bad">المحل مخفي من الموقع هسه، والرابط ما يفتح لحد ما يرجع.</small>}
      <div className="row">
        <Btn y className="sm" onClick={() => setOpen(true)}>
          لافتة بباركود
        </Btn>
        <Btn className="ghost sm" onClick={() => void copy(url).then(() => toast('انتسخ الرابط'))}>
          انسخه
        </Btn>
        <a className="btn ghost sm" href={`https://wa.me/?text=${encodeURIComponent(`${s.name}\nكل بضاعتنا وأسعارها هنا:\n${url}`)}`} target="_blank" rel="noopener noreferrer">
          <Icon n="chat" />
          واتساب
        </a>
      </div>
      </section>
      {open ? <PosterSheet s={s} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/* ---------- ملصقات الرف: 21 بالورقة، مقاس 63.5×38.1 ملم ---------- */
const PER = 21;
export function Labels({ l, onClose }: { l: Product[]; onClose: () => void }) {
  const [q, setQ] = useState<{ n: number; d: string }[] | null>(null);
  useEffect(() => {
    let off = false;
    Promise.all(l.map((p) => scan(link(`product/?id=${encodeURIComponent(p.id)}`)))).then((x) => !off && setQ(x), (e: unknown) => fail(e));
    return () => {
      off = true;
    };
  }, [l]);
  const pages = useMemo(() => Array.from({ length: Math.ceil(l.length / PER) }, (_, i) => l.slice(i * PER, i * PER + PER)), [l]);
  const all = pages.map((pg, i) => (
    <ul key={i}>
      {pg.map((p, j) => {
        const c = q?.[i * PER + j];
        return (
          <li key={p.id}>
            <div>
              <b>{p.name}</b>
              <strong>{fmt(p.price)}</strong>
              <span>د.ع لكل {p.unit}</span>
            </div>
            {c ? (
              <svg viewBox={`0 0 ${c.n} ${c.n}`} shapeRendering="crispEdges" role="img" aria-label={`كود ${p.name}`}>
                <path d={c.d} />
              </svg>
            ) : (
              <i />
            )}
          </li>
        );
      })}
    </ul>
  ));
  return (
    <Sheet
      title="ملصقات الأسعار"
      say={`${pages.length === 1 ? 'ورقة A4 وحدة' : pages.length === 2 ? 'ورقتين A4' : `${fmt(pages.length)} ${pages.length < 11 ? 'ورقات' : 'ورقة'} A4`}، والورقة تاخذ 21 ملصق بمقاس 63.5×38 ملم. تنطبع على ورق ملصقات أو ورق عادي وتنگص.`}
      onClose={onClose}
      wide
      foot={
        <Btn y disabled={!q} onClick={() => window.print()}>
          اطبعها
        </Btn>
      }
    >
      <div className="labs">{all}</div>
      <Print>
        <div className="labs">{all}</div>
      </Print>
    </Sheet>
  );
}
