'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { from, SETS, type Bit } from '@/lib/board';
import { arr, fmt, num, obj, store, str, uid } from '@/lib/base';
import { dims, photo, texture, thumb, uniq, type Group } from '@/lib/catalog';
import { add, toast, useMall } from '@/lib/engine';
import { ROOMS } from '@/lib/rooms';
import type { Offer } from '@/lib/types';
import { Price, Shot } from './bits';
import { Icon } from './Icon';
import { Rooms } from './Room';

/** الخامة، واسمها، وصورة المنتج اللي تنباع بيها */
const MATS: [string, string, string | null][] = [
  ['marble_carrara', 'كرارة', 'marble_carrara'],
  ['marble_mosul', 'مرمر موصلي', 'marble_mosul'],
  ['marble_beige', 'مرمر بيج', 'marble_beige'],
  ['marble_green', 'مرمر أخضر', 'marble_green'],
  ['granite', 'جرانيت أسود', 'granite'],
  ['terrazzo', 'تيرازو', 'terrazzo'],
  ['cotto', 'كوتّو', 'cotto'],
  ['glaze', 'قاشاني', 'glaze'],
  ['porc_grey', 'بورسلين رمادي', 'porc_grey'],
  ['microcement', 'مايكروسمنت', 'microcement'],
  ['brick', 'طابوق جفقيم', 'brick'],
  ['stone', 'حجر واجهات', 'stone'],
  ['parq_oak', 'باركيه بلوط', 'parq_oak'],
  ['parq_walnut', 'باركيه جوز', 'parq_walnut'],
  ['parq_herring', 'هيرنغبون', 'parq_herring'],
  ['parq_smoked', 'خشب مدخّن', 'parq_smoked'],
  ['slats', 'شرائح خشب', 'slats'],
  ['oak', 'بلوط', null],
  ['walnut', 'جوز', null],
  ['ash', 'دردار', null],
  ['fabric', 'قماش', null],
  ['wp_classic', 'ورق جدران كلاسيك', 'wp_classic'],
  ['quartz', 'كوارتز', 'top_quartz'],
  ['interlock', 'إنترلوك', 'interlock'],
];
const RATIO = 1.5;
const hOf = (b: Bit): number => {
  if (b.k === 'mat') return b.w;
  const [w, h] = dims(b.im);
  return (b.w * h) / w;
};

export function Moodboard() {
  const { cat } = useMall();
  const board = useRef<HTMLDivElement>(null);
  const [bits, setBits] = useState<Bit[]>([]);
  const [sel, setSel] = useState('');
  const [tab, setTab] = useState<'mat' | string>('mat');
  const [ready, setReady] = useState(false);
  const drag = useRef<{ id: string; dx: number; dy: number; size: boolean } | null>(null);
  useEffect(() => {
    const l = arr(store.get('zm_board'))
      .map(obj)
      .filter((b) => /^\w+$/.test(String(b.im)))
      .slice(0, 40)
      .map((b): Bit => ({ id: uid('b'), k: b.k === 'item' ? 'item' : 'mat', im: str(b.im, 30), x: num(b.x, -0.3, 1), y: num(b.y, -0.3, 1), w: num(b.w, 0.06, 1) }));
    setBits(l.length ? l : from(SETS[0]!));
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) store.set('zm_board', bits);
  }, [bits, ready]);

  /** قطعة تنحط على اللوحة: إلها صورة مقصوصة */
  const fits = (g: Group): Offer[] => cat.items.filter((x) => g.l.includes(x.d) && x.im && !x.ph && !['tiles', 'marble', 'paint', 'clad', 'plaster', 'insul'].includes(x.d));
  const tabs = cat.groups.filter((g) => ['home', 'water', 'power', 'open', 'yard', 'pro'].includes(g.k) && (!cat.items.length || fits(g).length));
  const goods = useMemo<Offer[]>(() => {
    const g = cat.groups.find((x) => x.k === tab);
    return g ? uniq(cat, fits(g)).slice(0, 40) : [];
  }, [cat, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const put = (k: Bit['k'], im: string): void => {
    if (bits.length >= 40) return toast('اللوحة امتلت، شيل قطعة أول');
    const b: Bit = { id: uid('b'), k, im, x: 0.36 + ((bits.length * 7) % 5) * 0.03, y: 0.14 + ((bits.length * 3) % 5) * 0.03, w: k === 'mat' ? 0.24 : 0.22 };
    setBits([...bits, b]);
    setSel(b.id);
  };
  const edit = (id: string, f: (b: Bit) => Bit): void => setBits((l) => l.map((b) => (b.id === id ? f(b) : b)));
  const kill = (id: string): void => {
    const old = bits;
    setBits(bits.filter((b) => b.id !== id));
    setSel('');
    toast('انشالت من اللوحة', { label: 'رجّعها', run: () => setBits(old) });
  };
  const size = (id: string, d: number): void => edit(id, (b) => ({ ...b, w: Math.max(0.07, Math.min(0.9, b.w * d)) }));
  const move = (e: React.PointerEvent): void => {
    const d = drag.current;
    const r = board.current?.getBoundingClientRect();
    if (!d || !r) return;
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.width;
    edit(d.id, (b) =>
      d.size
        ? { ...b, w: Math.max(0.07, Math.min(0.9, x - b.x)) }
        : { ...b, x: Math.max(-b.w / 2, Math.min(1 - b.w / 2, x - d.dx)), y: Math.max(-hOf(b) / 2, Math.min(1 / RATIO - hOf(b) / 2, y - d.dy)) },
    );
  };
  const save = async (): Promise<void> => {
    const W = 1800;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = W / RATIO;
    const g = c.getContext('2d');
    if (!g) return;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    for (const b of bits) {
      const im = new Image();
      im.src = b.k === 'mat' ? texture(b.im) : photo({ im: b.im });
      await im.decode().catch(() => undefined);
      if (!im.naturalWidth) continue;
      if (b.k === 'mat') {
        const s = Math.min(im.naturalWidth, im.naturalHeight);
        g.drawImage(im, 0, 0, s, s, b.x * W, b.y * W, b.w * W, b.w * W);
      } else g.drawImage(im, b.x * W, b.y * W, b.w * W, hOf(b) * W);
    }
    c.toBlob(
      (f) => {
        if (!f) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(f);
        a.download = 'ziru-atelier.jpg';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        toast('انحفظت صورة اللوحة');
      },
      'image/jpeg',
      0.92,
    );
  };
  /* كل شي باللوحة ينباع: الأرخص من كل مادة */
  const linked = useMemo<Offer[]>(() => {
    const want = [...new Set(bits.map((b) => (b.k === 'mat' ? MATS.find((m) => m[0] === b.im)?.[2] : b.im)).filter((v): v is string => !!v))];
    return want.map((im) => cat.items.filter((x) => x.im === im).sort((a, b) => a.p - b.p)[0]).filter((x): x is Offer => !!x);
  }, [bits, cat]);
  const cur = bits.find((b) => b.id === sel);
  const label = (b: Bit): string => (b.k === 'mat' ? (MATS.find((m) => m[0] === b.im)?.[1] ?? 'خامة') : (cat.items.find((x) => x.im === b.im)?.n ?? 'قطعة'));
  return (
    <section className="atel" aria-labelledby="mb">
      <header className="ph1">
        <h2 id="mb">سوّي لوحتك</h2>
        <p>اجمع الخامات والقطع على لوحة وحدة، وشوفهن سوا قبل ما تشتري.</p>
      </header>
      <div className="abar">
        <div className="chips" role="group" aria-label="لوحات جاهزة">
          {SETS.map((s) => (
            <button
              type="button"
              key={s.n}
              onClick={() => {
                const old = bits;
                setBits(from(s));
                setSel('');
                toast(`لوحة ${s.n}`, { label: 'رجّع لوحتي', run: () => setBits(old) });
              }}
            >
              {s.n}
            </button>
          ))}
        </div>
        <div className="prow">
          <button
            type="button"
            className="btn k"
            disabled={!bits.length}
            onClick={() => {
              const old = bits;
              setBits([]);
              toast('اللوحة فارغة', { label: 'رجّعها', run: () => setBits(old) });
            }}
          >
            لوحة فارغة
          </button>
          <button type="button" className="btn y" disabled={!bits.length} onClick={() => void save()}>
            <Icon n="img" />
            احفظها صورة
          </button>
        </div>
      </div>
      <div className="awork">
        <div className="boardw">
          <div className="canvas" dir="ltr" ref={board} onPointerDown={(e) => e.target === board.current && setSel('')}>
            {bits.map((b) => (
              <div
                key={b.id}
                className="bit"
                role="button"
                tabIndex={0}
                aria-label={label(b)}
                aria-pressed={sel === b.id}
                data-k={b.k}
                style={{ left: `${b.x * 100}%`, top: `${b.y * 100 * RATIO}%`, width: `${b.w * 100}%` }}
                onFocus={() => setSel(b.id)}
                onKeyDown={(e) => {
                  const d = ({ ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] } as Record<string, [number, number]>)[e.key];
                  if (d) {
                    e.preventDefault();
                    edit(b.id, (v) => ({ ...v, x: v.x + d[0], y: v.y + d[1] }));
                  } else if (e.key === 'Delete' || e.key === 'Backspace') kill(b.id);
                  else if (e.key === '+' || e.key === '=') size(b.id, 1.08);
                  else if (e.key === '-') size(b.id, 0.92);
                }}
                onPointerDown={(e) => {
                  const r = board.current!.getBoundingClientRect();
                  drag.current = { id: b.id, dx: (e.clientX - r.left) / r.width - b.x, dy: (e.clientY - r.top) / r.width - b.y, size: (e.target as HTMLElement).tagName === 'I' };
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setSel(b.id);
                }}
                onPointerMove={move}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
              >
                {b.k === 'mat' ? <span style={{ backgroundImage: `url(${texture(b.im)})` }} /> : <img src={photo({ im: b.im })} alt="" draggable={false} />}
                {sel === b.id ? <i /> : null}
              </div>
            ))}
            {bits.length ? null : <p dir="rtl">اضغط أي خامة أو قطعة حتى تنزل هنا</p>}
          </div>
          <div className="tools" role="group" aria-label="القطعة المختارة">
            {cur ? (
              <>
                <b>{label(cur)}</b>
                <button type="button" aria-label="صغّرها" onClick={() => size(cur.id, 0.88)}>
                  <Icon n="minus" />
                </button>
                <button type="button" aria-label="كبّرها" onClick={() => size(cur.id, 1.13)}>
                  <Icon n="plus" />
                </button>
                <button type="button" className="tx" onClick={() => setBits([...bits.filter((b) => b.id !== cur.id), cur])}>
                  لقدام
                </button>
                <button type="button" className="tx" onClick={() => setBits([cur, ...bits.filter((b) => b.id !== cur.id)])}>
                  لورا
                </button>
                <button type="button" aria-label="شيلها" onClick={() => kill(cur.id)}>
                  <Icon n="trash" />
                </button>
              </>
            ) : (
              <span>اضغط قطعة باللوحة حتى تحركها وتكبّرها</span>
            )}
          </div>
        </div>
        <section className="lib" aria-label="الخامات والقطع">
          <div className="chips" role="tablist" aria-label="المكتبة">
            <button type="button" role="tab" aria-selected={tab === 'mat'} onClick={() => setTab('mat')}>
              الخامات
            </button>
            {tabs.map((g) => (
              <button type="button" key={g.k} role="tab" aria-selected={tab === g.k} onClick={() => setTab(g.k)}>
                {g.n}
              </button>
            ))}
          </div>
          <div className="shelves" role="tabpanel">
            {tab === 'mat'
              ? MATS.map(([im, n]) => (
                  <button type="button" key={im} className="sw" onClick={() => put('mat', im)}>
                    <span style={{ backgroundImage: `url(${texture(im, true)})` }} />
                    {n}
                  </button>
                ))
              : goods.map((x) => (
                  <button type="button" key={x.id} className="sw" onClick={() => put('item', x.im!)}>
                    <img src={thumb(x)} alt="" loading="lazy" />
                    {x.n}
                  </button>
                ))}
          </div>
        </section>
      </div>
      {linked.length ? (
        <section className="bill" aria-labelledby="al">
          <h2 id="al">اللي باللوحة، من المحلات</h2>
          <ul>
            {linked.map((x) => (
              <li key={x.id}>
                <Shot x={x} sizes="200px" />
                <div>
                  <Link href={`/product/?id=${x.id}`}>
                    <b>{x.n}</b>
                  </Link>
                  <small>{x.shop.name}</small>
                </div>
                <Price n={x.p} u={x.u} />
                <button type="button" className="btn k sm" aria-label={`أضف ${x.n}`} onClick={() => add(x.id)}>
                  أضف
                </button>
              </li>
            ))}
          </ul>
          <footer>
            <p>
              وحدة من كل مادة
              <Price n={linked.reduce((s, x) => s + x.p, 0)} />
            </p>
            <button
              type="button"
              className="btn y big"
              onClick={() => {
                for (const x of linked) add(x.id, 1, true);
                toast(`${fmt(linked.length)} مواد صارت بالسلة`);
              }}
            >
              <Icon n="cart" />
              ضيفها كلها
            </button>
          </footer>
        </section>
      ) : null}
    </section>
  );
}

/** الأتيليه: غرفة جاهزة تتسوّق منها، وبعدها لوحة الزبون */
export function Atelier() {
  const q = useSearchParams().get('r') ?? '';
  const [first] = useState(ROOMS.some((r) => r.k === q) ? q : 'salon');
  return (
    <>
      <Rooms first={first} pick={(k) => history.replaceState(null, '', `${location.pathname}?r=${k}`)} />
      <Moodboard />
    </>
  );
}
