'use client';
// خريطة اختيار المكان: الدبوس ثابت بالنص والخريطة تتحرك جوّاه، مثل تطبيقات التوصيل
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react';
import { at, CENTER, hold, inIraq, MAX, MIN, px, SIZE, TILE } from '@/lib/geo';
import type { Geo } from '@/lib/types';
import { Sheet } from './bits';
import { Icon } from './Icon';

/** الصورة وحدها: مربعات حول نقطة بالنص */
export function Tiles({ c, z, fail }: { c: Geo; z: number; fail?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [[w, h], setBox] = useState([0, 0]);
  useEffect(() => {
    const e = ref.current;
    if (!e) return;
    const o = new ResizeObserver(() => setBox([e.clientWidth, e.clientHeight]));
    o.observe(e);
    return () => o.disconnect();
  }, []);
  const [cx, cy] = px(c, z);
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;
  const l: { x: number; y: number }[] = [];
  if (w) for (let y = Math.floor(y0 / SIZE); y * SIZE < y0 + h; y++) for (let x = Math.floor(x0 / SIZE); x * SIZE < x0 + w; x++) if (y >= 0 && y < 2 ** z) l.push({ x, y });
  return (
    <div className="tiles" ref={ref} aria-hidden="true">
      {l.map((t) => (
        <img
          key={`${z}-${t.x}-${t.y}`}
          src={TILE(z, t.x, t.y)}
          width={SIZE}
          height={SIZE}
          alt=""
          draggable={false}
          style={{ transform: `translate(${Math.round(t.x * SIZE - x0)}px,${Math.round(t.y * SIZE - y0)}px)` }}
          onError={(e) => {
            e.currentTarget.style.visibility = 'hidden';
            fail?.();
          }}
        />
      ))}
    </div>
  );
}
export const Credit = () => (
  <a className="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" dir="ltr">
    © OpenStreetMap
  </a>
);

export function MapPick({ geo, gov, done, close }: { geo?: Geo; gov: string; done: (g: Geo) => void; close: () => void }) {
  const [c, setC] = useState<Geo>(() => geo ?? CENTER[gov] ?? CENTER.بغداد!);
  const [z, setZ] = useState(geo ? 17 : 12);
  const [say, setSay] = useState('');
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(false);
  /** الدبوس على مركز المدينة قبل ما يحرّك شي مو مكان الزبون */
  const [moved, setMoved] = useState(!!geo);
  const ptr = useRef(new Map<number, [number, number]>());
  const gap = useRef(0);
  const zoom = useCallback((d: number) => setZ((v) => Math.min(MAX, Math.max(MIN, v + d))), []);
  const shift = (dx: number, dy: number): void => {
    setMoved(true);
    setC((v) => {
      const [x, y] = px(v, z);
      return hold(at([x - dx, y - dy], z));
    });
  };
  const span = (): number => {
    const [a, b] = [...ptr.current.values()];
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  };
  const down = (e: PointerEvent<HTMLDivElement>): void => {
    if ((e.target as HTMLElement).closest('a,button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    ptr.current.set(e.pointerId, [e.clientX, e.clientY]);
    gap.current = span();
  };
  const move = (e: PointerEvent): void => {
    const was = ptr.current.get(e.pointerId);
    if (!was) return;
    ptr.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.current.size > 1) {
      const s = span();
      if (gap.current && (s > gap.current * 1.5 || s < gap.current / 1.5)) {
        zoom(s > gap.current ? 1 : -1);
        gap.current = s;
      }
      return;
    }
    shift(e.clientX - was[0], e.clientY - was[1]);
  };
  const up = (e: PointerEvent): void => {
    ptr.current.delete(e.pointerId);
    gap.current = 0;
  };
  const turn = useRef(0);
  const wheel = (e: WheelEvent): void => {
    turn.current += e.deltaY;
    if (Math.abs(turn.current) < 60) return;
    zoom(turn.current < 0 ? 1 : -1);
    turn.current = 0;
  };
  const keys = (e: KeyboardEvent): void => {
    const s = 60;
    const by: Record<string, [number, number]> = { ArrowUp: [0, s], ArrowDown: [0, -s], ArrowLeft: [s, 0], ArrowRight: [-s, 0] };
    const d = by[e.key];
    if (d) shift(...d);
    else if (e.key === '+' || e.key === '=') zoom(1);
    else if (e.key === '-') zoom(-1);
    else return;
    e.preventDefault();
  };
  const here = (): void => {
    if (!('geolocation' in navigator)) return setSay('هذا المتصفح ما يعرف موقعك. حرّك الخريطة وحط الدبوس على بيتك.');
    setBusy(true);
    setSay('');
    navigator.geolocation.getCurrentPosition(
      ({ coords: p }) => {
        setBusy(false);
        if (!inIraq(p.latitude, p.longitude)) return setSay('موقعك يبين برّا العراق. حرّك الخريطة على مكان التوصيل.');
        setC([p.latitude, p.longitude]);
        setMoved(true);
        setZ(17);
        setSay(p.accuracy > 150 ? 'الموقع تقريبي. حرّك الخريطة لحد ما يصير الدبوس على بابك.' : 'هذا مكانك. إذا الباب بعيد شوية، حرّك الخريطة.');
      },
      (e) => {
        setBusy(false);
        setSay(e.code === e.PERMISSION_DENIED ? 'المتصفح مانع موقعك. افتحه من إعدادات الموقع، أو حرّك الخريطة بإيدك.' : 'ما انعرف موقعك هسه. حرّك الخريطة بإيدك.');
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 },
    );
  };
  return (
    <Sheet title="مكانك على الخريطة" close={close}>
      <div className="mapp" role="group" tabIndex={0} aria-label="الخريطة. حرّكها بالأسهم، وقرّب بعلامة زائد" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel} onKeyDown={keys}>
        <Tiles c={c} z={z} fail={() => setBad(true)} />
        <i className="dot1" aria-hidden="true" />
        <div className="zm">
          <button type="button" aria-label="قرّب" disabled={z >= MAX} onClick={() => zoom(1)}>
            <Icon n="plus" />
          </button>
          <button type="button" aria-label="بعّد" disabled={z <= MIN} onClick={() => zoom(-1)}>
            <Icon n="minus" />
          </button>
        </div>
        <Credit />
      </div>
      <p className="note" role="status">
        {bad ? 'صورة الخريطة ما نزلت كلها. زر «موقعي هسه» يشتغل حتى بلاها.' : say || 'حرّك الخريطة لحد ما يصير الدبوس على بابك.'}
      </p>
      <div className="prow">
        <button type="button" className="btn k" disabled={busy} onClick={here}>
          {busy ? 'يدوّر…' : 'موقعي هسه'}
        </button>
        <button type="button" className="btn y" disabled={!moved} onClick={() => done([+c[0].toFixed(5), +c[1].toFixed(5)])}>
          هذا المكان
        </button>
      </div>
    </Sheet>
  );
}
