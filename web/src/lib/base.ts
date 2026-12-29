// أدوات صغيرة: المسارات، الأرقام، والتخزين
export const BASE = process.env.NEXT_PUBLIC_BASE ?? '';
export const asset = (p: string): string => `${BASE}/${p}`;

export const fmt = (n: number): string => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 1 });

/** العدد بالعربي: واحد، اثنين، 3-10، فوق */
export const cnt = (n: number, one: string, two: string, few: string, many: string): string => (n === 1 ? one : n === 2 ? two : `${fmt(n)} ${n > 2 && n < 11 ? few : many}`);
export const nShops = (n: number): string => cnt(n, 'محل واحد', 'محلين', 'محلات', 'محل');
export const nItems = (n: number): string => cnt(n, 'مادة وحدة', 'مادتين', 'مواد', 'مادة');

const UNIT = new Map([
  ['قطعة', ['قطعة وحدة', 'قطعتين', 'قطع']],
  ['طقم', ['طقم واحد', 'طقمين', 'أطقم']],
  ['سطل', ['سطل واحد', 'سطلين', 'سطول']],
  ['كيس', ['كيس واحد', 'كيسين', 'أكياس']],
  ['متر', ['متر واحد', 'مترين', 'أمتار']],
  ['لفة', ['لفة وحدة', 'لفتين', 'لفات']],
  ['لوح', ['لوح واحد', 'لوحين', 'ألواح']],
  ['رول', ['رول واحد', 'رولين', 'رولات']],
  ['لتر', ['لتر واحد', 'لترين', 'لترات']],
] as [string, [string, string, string]][]);
/** الكمية ويا وحدتها مثل ما تنحچي: لفتين، 4 قطع، 20 م² */
export const qty = (n: number, u: string): string => {
  const w = UNIT.get(u);
  return w && Number.isInteger(n) ? cnt(n, ...w, u) : `${fmt(n)} ${u}`;
};

const LATN = 'ar-IQ-u-nu-latn';
export const day = (t: number): string => new Date(t).toLocaleDateString(LATN, { weekday: 'long', day: 'numeric', month: 'long' });
export const when = (t: number | string): string => new Date(t).toLocaleString(LATN, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

/** أرقام الكيبورد العربي والفارسي تصير لاتينية */
export const latin = (v: string): string =>
  v
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
    .replace(/٫/g, '.');
export const digits = (v: string): string => latin(v).replace(/\D/g, '');

/** الأرقام العربية و+964 تنكتب مثل 07 */
export function phone(v: string): string | null {
  let t = digits(v).replace(/^00/, '');
  if (t.startsWith('964')) t = `0${t.slice(3).replace(/^0/, '')}`;
  if (/^7\d{9}$/.test(t)) t = `0${t}`;
  return /^07\d{9}$/.test(t) ? t : null;
}
export const showPhone = (p: string): string => `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}`;

export const uid = (p: string): string =>
  p +
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => x.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 10);

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const obj = (v: unknown): Record<string, unknown> => (isObj(v) ? v : {});
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const str = (v: unknown, max: number): string => (v == null ? '' : String(v)).slice(0, max);
export const num = (v: unknown, lo = 0, hi = 1e15): number => Math.max(lo, Math.min(hi, Number(v) || 0));

/** تخزين خربان أو مقفول ما يوقّف الموقع */
export const store = {
  get(k: string): unknown {
    try {
      return JSON.parse(localStorage.getItem(k) ?? 'null');
    } catch {
      return null;
    }
  },
  set(k: string, v: unknown): boolean {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
  del(k: string): void {
    try {
      localStorage.removeItem(k);
    } catch {
      /* مقفول */
    }
  },
};

export const still = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
