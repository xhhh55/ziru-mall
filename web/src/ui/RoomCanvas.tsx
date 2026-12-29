'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fmt } from '@/lib/base';
import { gpu } from '@/lib/gpu';
import { toast } from '@/lib/engine';
import type { Look, Mark, RoomView } from '@/lib/room';
import { Icon } from './Icon';

/** الغرفة الحية: تنسحب يمين ويسار، والأرقام على حيطانها. اللي متصفحه ما يدعمها يشوف الرسم */
export function RoomCanvas({ look, fallback }: { look: Look; fallback: ReactNode }) {
  const c = useRef<HTMLCanvasElement>(null);
  const v = useRef<RoomView | null>(null);
  const now = useRef(look);
  now.current = look;
  const [st, setSt] = useState<'wait' | 'on' | 'no'>('wait');
  const [marks, setMarks] = useState<Mark[]>([]);
  useEffect(() => {
    const el = c.current!;
    let gone = false;
    const see = new IntersectionObserver(([e]) => v.current?.show(!!e?.isIntersecting), { rootMargin: '80px' });
    const size = new ResizeObserver(() => v.current?.restart());
    const lost = (e: Event): void => {
      e.preventDefault();
      setSt('no');
    };
    void import('@/lib/room')
      .then(({ RoomView }) => {
        if (gone) return;
        const r = new RoomView(el, !gpu());
        v.current = r;
        r.onMarks = setMarks;
        r.onReady = () => setSt('on');
        r.set(now.current);
        see.observe(el);
        size.observe(el);
        el.addEventListener('webglcontextlost', lost);
      })
      .catch(() => {
        if (!gone) setSt('no');
      });
    return () => {
      gone = true;
      see.disconnect();
      size.disconnect();
      el.removeEventListener('webglcontextlost', lost);
      v.current?.close();
      v.current = null;
    };
  }, []);
  const key = JSON.stringify(look);
  useEffect(() => v.current?.set(now.current), [key]);

  const at = useRef<{ id: number; x: number; y: number; ok: boolean } | null>(null);
  const save = async (): Promise<void> => {
    const b = await v.current?.save();
    if (!b) return toast('ما انحفظت الصورة، جرّب مرة ثانية');
    const u = URL.createObjectURL(b);
    Object.assign(document.createElement('a'), { href: u, download: 'ziru-room.jpg' }).click();
    window.setTimeout(() => URL.revokeObjectURL(u), 4000);
    toast('انحفظت صورة الغرفة');
  };
  const { l, w, h } = look.room;
  if (st === 'no') return <>{fallback}</>;
  return (
    <div className="rv" data-on={st === 'on' || undefined}>
      <canvas
        ref={c}
        tabIndex={0}
        role="img"
        aria-label={`غرفة ${fmt(l)} في ${fmt(w)} متر، ارتفاعها ${fmt(h)}. الأسهم تديرها`}
        onPointerDown={(e) => {
          at.current = { id: e.pointerId, x: e.clientX, y: e.clientY, ok: e.pointerType === 'mouse' };
        }}
        onPointerMove={(e) => {
          const a = at.current;
          if (!a || a.id !== e.pointerId) return;
          const dx = e.clientX - a.x;
          const dy = e.clientY - a.y;
          /* باللمس: السحب بالعرض يدير، وبالطول تنزل الصفحة عادي */
          if (!a.ok) {
            if (Math.abs(dx) < 6) return;
            a.ok = true;
          }
          if (!e.currentTarget.hasPointerCapture(a.id)) e.currentTarget.setPointerCapture(a.id);
          a.x = e.clientX;
          a.y = e.clientY;
          v.current?.turn(dx, e.pointerType === 'mouse' ? dy : 0);
        }}
        onPointerUp={() => (at.current = null)}
        onPointerCancel={() => (at.current = null)}
        onKeyDown={(e) => {
          const d = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
          if (!d) return;
          e.preventDefault();
          v.current?.turn(d[0]!, d[1]!);
        }}
      />
      {marks.map(([x, y, t], i) => (
        <b key={i} aria-hidden="true" style={{ left: `${x}%`, top: `${y}%` }}>
          {t}
        </b>
      ))}
      <button type="button" className="btn rvs" aria-label="احفظ الصورة" onClick={() => void save()} disabled={st !== 'on'}>
        <Icon n="img" />
        <span>احفظ الصورة</span>
      </button>
    </div>
  );
}
