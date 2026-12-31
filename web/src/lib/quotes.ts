// تسعيرة المشروع: شكل البيانات، وحساب أرخص خلطة بين العروض ويا أجور التوصيل
import { arr, num, obj, str } from './base';
import { isDept, isSpace, sold, SPACES } from './catalog';
import { isSector, type SectorKey } from './config';
import type { DeptKey, Offer, SpaceKey } from './types';

export interface QLine {
  n: string;
  q: number;
  u: string;
  d?: DeptKey;
  /** رقم المنتج إذا مختار من السوق */
  i?: string;
}
/** مادة من السوق سطر بالتسعيرة. الصنف اللي ما عند أي محل ينكتب اسمه بس */
export const asLine = (x: Offer, q: number): QLine => ({ n: x.n, q, u: x.u, d: x.d, ...(sold(x) ? { i: x.id } : {}) });
export interface QPrice {
  p: number;
  n?: string;
  i?: string;
}
export interface QOffer {
  id: number;
  shop: string;
  name: string;
  area: string;
  /** بنفس ترتيب المواد. null = ما عنده */
  prices: (QPrice | null)[];
  fee: number;
  days: number | null;
  note: string;
  /** السعر للكل سوا */
  whole: boolean;
  total: number;
  until: number;
  status: 'sent' | 'won' | 'lost' | 'old' | 'back';
  t: number;
}
export type Due = '' | 'now' | 'month' | 'plan';
export interface QBase {
  id: string;
  sector: SectorKey;
  space: SpaceKey | '';
  area: string;
  size: number | null;
  budget: number | null;
  due: Due;
  note: string;
  lines: QLine[];
  status: 'open' | 'done' | 'close';
  pics: number;
  t: number;
  until: number;
}
export interface Quote extends QBase {
  name: string;
  phone: string;
  /** كم محل وصله */
  to: number;
  offers: QOffer[];
  /** الطلبات اللي طلعت منها */
  orders: string[];
}
export const DUES: [Due, string][] = [
  ['now', 'هسه'],
  ['month', 'خلال شهر'],
  ['plan', 'بعدني أخطط'],
];
export const UNITS = ['قطعة', 'طقم', 'م²', 'متر', 'كيس', 'سطل', 'لوح', 'لفة', 'كارتون', 'كغم'];
export const MAX_LINES = 40;
export const MAX_PICS = 4;

const line = (v: unknown): QLine => {
  const l = obj(v);
  return { n: str(l.n, 70), q: num(l.q, 0, 99999), u: str(l.u, 14) || 'قطعة', ...(isDept(l.d) ? { d: l.d } : {}), ...(l.i ? { i: str(l.i, 60) } : {}) };
};
export const cleanLines = (v: unknown): QLine[] =>
  arr(v)
    .slice(0, MAX_LINES)
    .map(line)
    .filter((l) => l.n);
export function cleanOffer(v: unknown): QOffer | null {
  const o = obj(v);
  if (!o.id) return null;
  return {
    id: num(o.id),
    shop: str(o.shop, 40),
    name: str(o.name, 50),
    area: str(o.area, 40),
    prices: arr(o.prices).map((p) => (p ? { p: num(obj(p).p), ...(obj(p).n ? { n: str(obj(p).n, 70) } : {}), ...(obj(p).i ? { i: str(obj(p).i, 60) } : {}) } : null)),
    fee: num(o.fee),
    days: o.days == null ? null : num(o.days, 0, 90),
    note: str(o.note, 400),
    whole: o.whole === true,
    total: num(o.total),
    until: num(o.until),
    status: (['sent', 'won', 'lost', 'old', 'back'] as const).find((s) => s === o.status) ?? 'old',
    t: num(o.t),
  };
}
export function cleanBase(v: unknown): QBase | null {
  const q = obj(v);
  if (!/^Q[A-Z0-9]{7}$/.test(String(q.id))) return null;
  return {
    id: String(q.id),
    sector: isSector(q.sector) ? q.sector : 'home',
    space: isSpace(q.space) ? q.space : '',
    area: str(q.area, 40),
    size: q.size ? num(q.size) : null,
    budget: q.budget ? num(q.budget) : null,
    due: DUES.find(([k]) => k === q.due)?.[0] ?? '',
    note: str(q.note, 800),
    lines: cleanLines(q.lines),
    status: q.status === 'done' ? 'done' : q.status === 'close' ? 'close' : 'open',
    pics: num(q.pics, 0, 4),
    t: num(q.t),
    until: num(q.until),
  };
}
export function cleanQuote(v: unknown): Quote | null {
  const b = cleanBase(v);
  const q = obj(v);
  return b
    ? {
        ...b,
        name: str(q.name, 60),
        phone: str(q.phone, 20),
        to: num(q.to),
        offers: arr(q.offers)
          .map(cleanOffer)
          .filter((o): o is QOffer => !!o),
        orders: arr(q.orders).map((x) => str(x, 16)),
      }
    : null;
}
/** «كافيه 80 م²» */
export const titleOf = (q: Pick<QBase, 'space' | 'size'>, sector: string): string => `${q.space ? SPACES[q.space].n : `مشروع ${sector}`}${q.size ? ` ${q.size} م²` : ''}`;
export const sumOf = (l: QLine, p: QPrice): number => Math.round(l.q * p.p);

/** لكل مادة رقم العرض اللي ينشرى منه. 0 = ما تنشرى */
export type Pick_ = number[];
export const openOffers = (q: Quote): QOffer[] => q.offers.filter((o) => o.status === 'sent');
const has = (o: QOffer, i: number): boolean => !!o.prices[i];
const wants = (q: Quote, off: ReadonlySet<number>): number[] => q.lines.flatMap((_, i) => (off.has(i) ? [] : [i]));

/** أرخص خلطة ويا التوصيل: يجرب كل مجموعة محلات، ويقدّم اللي تغطي مواد أكثر */
export function cheapest(q: Quote, off: ReadonlySet<number> = new Set()): Pick_ {
  const l = openOffers(q).slice(0, 10);
  const need = wants(q, off);
  let best: { n: number; t: number; p: Pick_ } | null = null;
  for (let m = 1; m < 1 << l.length; m++) {
    const set = l.filter((_, i) => m & (1 << i));
    const p: Pick_ = q.lines.map(() => 0);
    let t = set.reduce((a, o) => a + o.fee, 0);
    let ok = true;
    for (const o of set.filter((x) => x.whole))
      for (let i = 0; i < p.length; i++)
        if (has(o, i)) {
          /* عرض للكل سوا: ما يمشي إذا شلنا منه مادة أو تعارض ويا غيره */
          if (p[i] || off.has(i)) ok = false;
          else {
            p[i] = o.id;
            t += sumOf(q.lines[i]!, o.prices[i]!);
          }
        }
    if (!ok) continue;
    for (const i of need) {
      if (p[i]) continue;
      const o = set.filter((x) => !x.whole && has(x, i)).sort((a, b) => a.prices[i]!.p - b.prices[i]!.p)[0];
      if (o) {
        p[i] = o.id;
        t += sumOf(q.lines[i]!, o.prices[i]!);
      }
    }
    if (set.some((o) => !p.includes(o.id))) continue;
    const n = p.filter(Boolean).length;
    if (n && (!best || n > best.n || (n === best.n && t < best.t))) best = { n, t, p };
  }
  return best?.p ?? q.lines.map(() => 0);
}
/** يغيّر محل مادة وحدة، ويحترم العرض اللي سعره للكل سوا */
export function choose(q: Quote, p: Pick_, i: number, to: number): Pick_ {
  const l = openOffers(q);
  const by = (id: number): QOffer | undefined => l.find((o) => o.id === id);
  const out = [...p];
  /** يفك عرض «للكل سوا»: مواده تروح لأرخص محل ثاني يبيعها وحدها */
  const free = (id: number): void => {
    if (!by(id)?.whole) return;
    for (let j = 0; j < out.length; j++)
      if (out[j] === id) out[j] = l.filter((o) => !o.whole && has(o, j)).sort((a, b) => a.prices[j]!.p - b.prices[j]!.p)[0]?.id ?? 0;
  };
  const o = by(to);
  if (o?.whole) {
    for (let j = 0; j < out.length; j++) if (has(o, j) && out[j] !== to) free(out[j]!);
    for (let j = 0; j < out.length; j++) if (has(o, j)) out[j] = to;
    return out;
  }
  free(out[i]!);
  out[i] = to;
  return out;
}
export interface Part {
  o: QOffer;
  l: number[];
  sum: number;
}
/** الحساب: كل محل شكد ياخذ ويا توصيله */
export function split(q: Quote, p: Pick_): { parts: Part[]; total: number; miss: number } {
  const parts = openOffers(q).flatMap((o): Part[] => {
    const l = p.flatMap((id, i) => (id === o.id ? [i] : []));
    return l.length ? [{ o, l, sum: l.reduce((a, i) => a + sumOf(q.lines[i]!, o.prices[i]!), 0) }] : [];
  });
  return { parts, total: parts.reduce((a, x) => a + x.sum + x.o.fee, 0), miss: p.filter((x) => !x).length };
}
/** أقل سعر للمادة بين العروض */
export const lowOf = (q: Quote, i: number): number => Math.min(...openOffers(q).flatMap((o) => (o.prices[i] ? [o.prices[i].p] : [])));

/* ---------- المسودة: تبقى إذا طلع ورجع ---------- */
export interface Draft {
  id: string;
  sector: SectorKey | '';
  space: SpaceKey | '';
  area: string;
  size: number | null;
  budget: number | null;
  due: Due;
  note: string;
  lines: QLine[];
  /** لمحل واحد بس */
  shop: string;
}
export const draft = (v: unknown = {}): Draft => {
  const d = obj(v);
  return {
    id: str(d.id, 8),
    sector: isSector(d.sector) ? d.sector : '',
    space: isSpace(d.space) ? d.space : '',
    area: str(d.area, 40),
    size: d.size ? num(d.size, 0, 99999) : null,
    budget: d.budget ? num(d.budget, 0, 1e11) : null,
    due: DUES.find(([k]) => k === d.due)?.[0] ?? '',
    note: str(d.note, 800),
    lines: cleanLines(d.lines),
    shop: str(d.shop, 40),
  };
};
