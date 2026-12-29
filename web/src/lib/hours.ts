// دوام المحل مكتوب بالكلام: «9 ص إلى 10 م». إذا انفهم نعرف فاتح هسه لو لا، وإذا لا ينكتب مثل ما هو
import { latin } from './base';

const ONE = /(\d{1,2})(?:[:.](\d{2}))?\s*(صباحا|صباح|مساء|ليلا|ظهرا|ظهر|عصرا|عصر|ص|م|ظ)/g;
const min = (h: number, m: number, t: string): number => {
  const pm = /^(م|ظ|ع|ل)/.test(t);
  /* 12 م بالدوام تعني نص الليل إذا هي وقت السد، ونحسبها بمكانها */
  return (h % 12) * 60 + m + (pm ? 720 : 0);
};
/** بداية ونهاية بالدقايق. null = ما انفهم */
export function parse(s: string): [number, number] | null {
  const t = latin(s).replace(/[\u064B-\u0652]/g, '').replace(/صباحاً/g, 'صباحا');
  if (/24\s*ساعه|24\s*ساعة/.test(t)) return [0, 1440];
  const l = [...t.matchAll(ONE)];
  if (l.length !== 2) return null;
  const [a, b] = l.map((x) => (Number(x[1]) <= 12 && Number(x[2] ?? 0) < 60 ? min(Number(x[1]), Number(x[2] ?? 0), x[3]!) : NaN)) as [number, number];
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  /* «10 ص إلى 12 م»: نص الليل مو الظهر، وأي سد قبل الفتح يعني اليوم الثاني */
  const end = Number(l[1]![1]) === 12 && /^م/.test(l[1]![3]!) ? 1440 : b;
  return a === end ? null : [a, end < a ? end + 1440 : end];
}
const say = (m: number): string => {
  const d = m % 1440;
  const h = Math.floor(d / 60);
  const mm = d % 60;
  return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, '0')}` : ''} ${h < 12 ? 'ص' : h === 12 ? 'ظهراً' : 'م'}`.replace(/^12 ص$/, '12 بالليل');
};
const CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baghdad', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** فاتح هسه بتوقيت بغداد، ولحد شوكت */
export function openNow(s: string, at: number | Date = Date.now()): { on: boolean; t: string } | null {
  const r = parse(s);
  if (!r) return null;
  if (r[1] - r[0] >= 1440) return { on: true, t: 'فاتح 24 ساعة' };
  const [h, m] = CLOCK.format(at).split(':').map(Number) as [number, number];
  const n = h * 60 + m;
  const on = (n >= r[0] && n < r[1]) || n + 1440 < r[1];
  return on ? { on, t: `فاتح هسه، لحد ${say(r[1])}` } : { on, t: `مسدود هسه، يفتح ${say(r[0])}` };
}
