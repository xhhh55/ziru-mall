// الأخطاء اللي تصير عند الناس توصل لصفحة «المراقبة». بلا اسم ولا رقم ولا عنوان: الرسالة، الصفحة، ونوع الجهاز بس
import { API, KEY } from './api';

const SRC = process.env.NEXT_PUBLIC_PANEL ? 'panel' : 'site';
const MAX = 5;
/** مو أخطاء من عدنا: نت انقطع، إضافة بالمتصفح، أو صفحة انسدت بنص الطلب */
const NOISE = /ResizeObserver|fetch|network|load failed|abort|extension:|script error|NotAllowedError|NotFoundError: The object|cancell?ed|timed? ?out|QuotaExceeded|Loading (CSS )?chunk|The play\(\) request/i;
const seen = new Set<string>();

const text = (e: unknown): [string, string] => {
  if (e instanceof Error) return [`${e.name}: ${e.message}`, e.stack ?? ''];
  if (e && typeof e === 'object') {
    const o = e as Record<string, unknown>;
    return [[o.code, o.message ?? o.error ?? JSON.stringify(e)].filter(Boolean).join(': '), [o.details, o.hint].filter(Boolean).join('\n')];
  }
  return [String(e), ''];
};
export function report(e: unknown, where = ''): void {
  if (typeof window === 'undefined' || navigator.webdriver) return;
  const [msg, stack] = text(e);
  if (!msg || NOISE.test(msg) || /(chrome|moz|safari-web)-extension:/.test(stack) || seen.has(msg) || seen.size >= MAX) return;
  seen.add(msg);
  /* الرابط بلا ? و#: بيهم أرقام طلبات ومفاتيح */
  const b = { src: SRC, msg: msg.slice(0, 400), page: location.pathname + (where ? ` (${where})` : ''), stack: stack.slice(0, 2000), ver: process.env.NEXT_PUBLIC_V ?? '' };
  void fetch(`${API}/rest/v1/rpc/oops`, { method: 'POST', keepalive: true, headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ e: b }) }).catch(() => undefined);
}
let on = false;
export function watch(): void {
  if (on) return;
  on = true;
  addEventListener('error', (e) => {
    /* صورة أو ملف ما نزل يجي بلا رسالة، وهذا نت مو خلل */
    if (e.error || (e.message && e.filename.startsWith(location.origin))) report(e.error ?? `${e.message} (${e.filename}:${e.lineno})`);
  });
  addEventListener('unhandledrejection', (e) => report(e.reason, 'promise'));
  addEventListener('securitypolicyviolation', (e) => {
    if (e.sourceFile?.startsWith(location.origin)) report(`CSP ${e.effectiveDirective}: ${e.blockedURI.split('?')[0]}`);
  });
}
