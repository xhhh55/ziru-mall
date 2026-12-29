'use client';
// القطعة بغرفة الزبون بكاميرا موبايله وبمقاسها الحقيقي: Quick Look بالآيفون وScene Viewer بالأندرويد
import { useEffect, useRef, useState } from 'react';
import { asset, fmt } from '@/lib/base';
import { canTurn, place } from '@/lib/catalog';
import { add } from '@/lib/engine';
import type { Offer } from '@/lib/types';
import { Sheet } from './bits';

/* لازم صورة وحدة جوّا الرابط حتى الآيفون يفتح الكاميرا مباشرة */
const PIC =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23111827' stroke-width='1.9' stroke-linejoin='round'%3E%3Cpath d='M12 7l5 2.8v5.4L12 18l-5-2.8V9.8zM7 9.8l5 2.8 5-2.8M12 12.6V18M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4'/%3E%3C/svg%3E";

/** كود QR ينرسم مربع مربع. المكتبة تنزل بس من ينضغط الزر */
async function scan(url: string): Promise<{ n: number; d: string }> {
  const { default: qr } = await import('qrcode-generator');
  const c = qr(0, 'M');
  c.addData(url);
  c.make();
  const n = c.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (c.isDark(r, k)) d += `M${k} ${r}h1v1h-1z`;
  return { n, d };
}

export function InRoom({ x }: { x: Offer }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const [os, setOs] = useState<'ios' | 'android' | 'desk' | null>(null);
  const [code, setCode] = useState<{ n: number; d: string } | null>(null);
  const ok = canTurn(x) && place(x) !== 'hang';
  useEffect(() => {
    const a = document.createElement('a');
    setOs(a.relList?.supports?.('ar') ? 'ios' : /android/i.test(navigator.userAgent) ? 'android' : matchMedia('(pointer: fine)').matches ? 'desk' : null);
  }, []);
  /* زر «ضيفها للسلة» داخل كاميرا الآيفون يرجّع هاي الرسالة */
  useEffect(() => {
    const a = ref.current;
    if (!a || os !== 'ios') return;
    const tap = (e: Event): void => {
      if ((e as MessageEvent).data === '_apple_ar_quicklook_button_tapped') add(x.id);
    };
    a.addEventListener('message', tap);
    return () => a.removeEventListener('message', tap);
  }, [os, x.id]);
  if (!ok || !os) return null;
  if (os === 'desk')
    return (
      <>
        <button type="button" className="btn y" onClick={() => void scan(`${location.origin}${asset(`product/?id=${encodeURIComponent(x.id)}`)}`).then(setCode)}>
          <img src={PIC} width={24} height={24} alt="" />
          شوفها بغرفتك
        </button>
        {code ? (
          <Sheet title="شوفها بغرفتك" close={() => setCode(null)}>
            <svg className="qr" viewBox={`-2 -2 ${code.n + 4} ${code.n + 4}`} shapeRendering="crispEdges" role="img" aria-label="كود يفتح القطعة بالموبايل">
              <path d={code.d} />
            </svg>
            <p>صوّر الكود بكاميرا موبايلك، ومن تنفتح الصفحة اضغط «شوفها بغرفتك». تنزل القطعة گدامك بمقاسها الحقيقي.</p>
          </Sheet>
        ) : null}
      </>
    );
  const q = (v: string): string => encodeURIComponent(v);
  const href =
    os === 'ios'
      ? `${asset(`img/ar/${x.im}.usdz`)}#allowsContentScaling=0&callToAction=${q('ضيفها للسلة')}&checkoutTitle=${q(x.n)}&checkoutSubtitle=${q(x.shop.name)}&price=${q(`${fmt(x.p)} د.ع`)}`
      : `intent://arvr.google.com/scene-viewer/1.0?file=${q(`${location.origin}${asset(`img/ar/${x.im}.glb`)}`)}&mode=ar_preferred&resizable=false&enable_vertical_placement=true&title=${q(x.n)}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${q(location.href)};end;`;
  return (
    <a ref={ref} className="btn y" rel={os === 'ios' ? 'ar' : undefined} href={href}>
      <img src={PIC} width={24} height={24} alt="" />
      شوفها بغرفتك
    </a>
  );
}
