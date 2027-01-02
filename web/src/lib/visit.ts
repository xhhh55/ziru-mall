// عدّاد الزيارات: كم مرة انفتحت كل صفحة ومن وين. ما يرسل منو، ولا يحط كوكي، ولا يربط زيارة بزيارة
import { API, KEY } from './api';

const PAGES = ['home', 'market', 'stores', 'store', 'product', 'cart', 'checkout', 'orders', 'account', 'support', 'sector', 'quote', 'atelier', 'calculator', 'legal'];
const FROM: [RegExp, string][] = [
  [/(^|\.)google\./, 'google'],
  [/(^|\.)(facebook|fb)\.(com|me)$/, 'facebook'],
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp'],
  [/(^|\.)(telegram\.org|t\.me)$/, 'telegram'],
  [/(^|\.)snapchat\.com$/, 'snapchat'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
];
/** متصفح داخل تطبيق: ما يرسل من وين جاي، بس اسمه يدل عليه */
const APP: [RegExp, string][] = [
  [/Instagram/, 'instagram'],
  [/FBAN|FBAV|FB_IAB/, 'facebook'],
  [/musical_ly|BytedanceWebview|TikTok/i, 'tiktok'],
  [/Snapchat/, 'snapchat'],
  [/WhatsApp/, 'whatsapp'],
  [/Telegram/, 'telegram'],
];
/** null = من داخل الموقع نفسه، فهي مو زيارة جديدة */
export function source(ref: string, ua: string, own: string): string | null {
  let host = '';
  try {
    const u = new URL(ref);
    if (u.origin === own) return null;
    /* رابط من تطبيق أندرويد */
    host = u.protocol === 'android-app:' ? (/facebook|instagram|whatsapp|telegram|snapchat|google|youtube/.exec(ref)?.[0] ?? '') + '.com' : u.hostname;
  } catch {
    /* بلا مصدر */
  }
  const hit = FROM.find(([r]) => r.test(host)) ?? APP.find(([r]) => r.test(ua));
  return hit ? hit[1] : host ? 'link' : 'direct';
}
/** نص ساعة بلا حركة = زيارة جديدة */
const GAP = 18e5;
let last = '';
let wait: ReturnType<typeof setTimeout> | undefined;

const robot = (): boolean => navigator.webdriver || /bot|crawl|spider|headless|lighthouse|preview|facebookexternalhit/i.test(navigator.userAgent);
/** شغل الفريق مو زيارات زبائن: اللي داخل للوحة من نفس المتصفح ما ينحسب */
const staff = (): boolean => {
  try {
    return !!localStorage.getItem('ziru-panel');
  } catch {
    return false;
  }
};
export function visit(path: string, id: string): void {
  const s = path.split('/')[1] ?? '';
  const p = s === '' ? 'gate' : s;
  const r = p === 'store' || p === 'product' ? id : '';
  const key = `${p}/${r}`;
  if ((p !== 'gate' && !PAGES.includes(p)) || key === last || robot() || staff()) return;
  last = key;
  clearTimeout(wait);
  /* اللي يمر بأقل من ثانية ما شافها، والعدّ ما يزاحم أول تحميل */
  wait = setTimeout(() => {
    const now = Date.now();
    let first = true;
    let src: string | null = 'direct';
    try {
      const t = Number(sessionStorage.getItem('zm_v') ?? 0);
      if (now - t < GAP) first = false;
      else if (!t) {
        src = source(document.referrer, navigator.userAgent, location.origin);
        if (src === null) first = false;
      }
      sessionStorage.setItem('zm_v', String(now));
    } catch {
      first = false;
    }
    const phone = (navigator as { userAgentData?: { mobile: boolean } }).userAgentData?.mobile ?? /Mobi|Android|iPhone/.test(navigator.userAgent);
    void fetch(`${API}/rest/v1/rpc/visit`, { method: 'POST', keepalive: true, headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ p, r, first, src: src ?? '', phone }) }).catch(() => undefined);
  }, 1000);
}
