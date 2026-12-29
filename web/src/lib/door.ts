// الدخول من واجهة المحل: الكاميرا تمشي للباب، وتنفتح صفحة المحل من جوّا. المتصفح اللي ما يدعمها يفتح الصفحة عادي
import type { MouseEvent } from 'react';
import { still } from './base';

let in_: (() => void) | null = null;
/** صفحة المحل تنادي هذا أول ما تنرسم */
export const arrived = (): void => {
  in_?.();
  in_ = null;
};
export function enter(e: MouseEvent<HTMLAnchorElement>, go: () => void, inside: string): void {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !document.startViewTransition || still()) return;
  e.preventDefault();
  const r = e.currentTarget.getBoundingClientRect();
  const el = document.documentElement;
  /* الباب بأسفل الواجهة وبنصها */
  el.style.setProperty('--dx', `${r.left + r.width / 2}px`);
  el.style.setProperty('--dy', `${Math.min(innerHeight, r.top + r.height * 0.8)}px`);
  el.dataset.door = '';
  const im = new Image();
  im.src = inside;
  const ready = Promise.race([im.decode().catch(() => undefined), new Promise((ok) => setTimeout(ok, 500))]);
  void ready.then(() => {
    const t = document.startViewTransition(
      () =>
        new Promise<void>((ok) => {
          in_ = ok;
          setTimeout(arrived, 1500);
          go();
        }),
    );
    void t.finished.catch(() => undefined).finally(() => delete el.dataset.door);
  });
}
