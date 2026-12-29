// فلترة القوائم وترتيبها. كل الاختيارات تنكتب بالرابط، حتى يرجع لها أو يرسلها
import { arr, num } from './base';
import { box, height, inSpace, lowest, tileOf, type Catalog } from './catalog';
import { isSector, sectorsOf, type SectorKey } from './config';
import { cut, side, SIDES, type Side } from './trust';
import type { Offer } from './types';

export interface Filt {
  /** أقل وأعلى سعر. 0 يعني بلا حد */
  lo: number;
  hi: number;
  shops: string[];
  /** سكني، تجاري، خدمي */
  sec: SectorKey | '';
  zone: Side | '';
  /** موجود بالمحل */
  have: boolean;
  /** عليه خصم */
  off: boolean;
  /** يوسع بمكان بهذا العرض والارتفاع، سنتيمتر */
  w: number;
  h: number;
  tile: string;
  sort: string;
}
const KEYS = ['lo', 'hi', 'sh', 'sc', 'zn', 'av', 'off', 'w', 'h', 'tile', 'sort'] as const;
export const read = (q: URLSearchParams): Filt => {
  const z = q.get('zn');
  const so = q.get('sort') ?? '';
  const sc = q.get('sc');
  return {
    lo: num(q.get('lo'), 0, 1e9),
    hi: num(q.get('hi'), 0, 1e9),
    shops: arr((q.get('sh') ?? '').split('.'))
      .filter((x): x is string => typeof x === 'string' && /^[\w-]{1,40}$/.test(x))
      .slice(0, 30),
    sec: isSector(sc) ? sc : '',
    zone: z === 'k' || z === 'r' ? z : '',
    have: q.get('av') === '1',
    off: q.get('off') === '1',
    w: num(q.get('w'), 0, 9999),
    h: num(q.get('h'), 0, 9999),
    tile: /^\d+×\d+$/.test(q.get('tile') ?? '') ? q.get('tile')! : '',
    sort: Object.hasOwn(SORTS, so) ? so : '',
  };
};
/** الرابط بعد التغيير، والقسم وكلمة البحث يبقون مثل ما هم */
export function link(q: URLSearchParams, f: Filt): string {
  const n = new URLSearchParams(q);
  for (const k of KEYS) n.delete(k);
  if (f.lo) n.set('lo', String(f.lo));
  if (f.hi) n.set('hi', String(f.hi));
  if (f.shops.length) n.set('sh', f.shops.join('.'));
  if (f.sec) n.set('sc', f.sec);
  if (f.zone) n.set('zn', f.zone);
  if (f.have) n.set('av', '1');
  if (f.off) n.set('off', '1');
  if (f.w) n.set('w', String(f.w));
  if (f.h) n.set('h', String(f.h));
  if (f.tile) n.set('tile', f.tile);
  if (f.sort) n.set('sort', f.sort);
  const s = n.toString();
  return `${location.pathname}${s ? `?${s}` : ''}`;
}
export const NONE: Filt = { lo: 0, hi: 0, shops: [], sec: '', zone: '', have: false, off: false, w: 0, h: 0, tile: '', sort: '' };
/** كم فلتر شغال، والترتيب ما ينحسب */
export const count = (f: Filt): number => (f.lo || f.hi ? 1 : 0) + f.shops.length + (f.sec ? 1 : 0) + (f.zone ? 1 : 0) + (f.have ? 1 : 0) + (f.off ? 1 : 0) + (f.w || f.h ? 1 : 0) + (f.tile ? 1 : 0);

const fits = (x: Offer, w: number, h: number): boolean => {
  const b = box(x);
  const t = b ? b[2] : height(x);
  if (w && (!b || b[0] > w)) return false;
  return !h || (t !== null && t <= h);
};
/** ينطبق على البضاعة قبل ما نختار الأرخص من كل مادة، حتى محل مختار ما يختفي لأن غيره أرخص */
export function filter(cat: Catalog, l: Offer[], f: Filt): Offer[] {
  const shops = new Set(f.shops);
  const ok = l.filter(
    (x) =>
      (!f.lo || x.p >= f.lo) &&
      (!f.hi || x.p <= f.hi) &&
      (!shops.size || shops.has(x.shop.id)) &&
      (!f.sec || sectorsOf(x, inSpace).includes(f.sec)) &&
      (!f.zone || side(x.shop.area) === f.zone) &&
      (!f.have || x.st !== 0) &&
      (!f.off || cut(x) > 0) &&
      ((!f.w && !f.h) || fits(x, f.w, f.h)) &&
      (!f.tile || tileOf(x) === f.tile),
  );
  return lowest(cat, ok);
}

export const SORTS: Record<string, string> = {
  '': 'الأنسب',
  lo: 'السعر من الأقل',
  hi: 'السعر من الأعلى',
  eta: 'الأسرع توصيل',
  cut: 'الأكثر خصم',
  hot: 'الأكثر مبيعاً',
  star: 'الأعلى تقييماً',
  new: 'الأحدث',
};
/** ترتيب بلا بيانات وراه ما ينعرض */
export const sorts = (l: Offer[]): string[] => [
  '',
  'lo',
  'hi',
  ...(new Set(l.map((x) => x.shop.eta)).size > 1 ? ['eta'] : []),
  ...(l.some((x) => cut(x)) ? ['cut'] : []),
  ...(l.some((x) => x.so) ? ['hot'] : []),
  ...(l.some((x) => x.rn) ? ['star'] : []),
  ...(l.some((x) => x.c) ? ['new'] : []),
];
export function sort(l: Offer[], k: string): Offer[] {
  const by: Record<string, (a: Offer, b: Offer) => number> = {
    lo: (a, b) => a.p - b.p,
    hi: (a, b) => b.p - a.p,
    eta: (a, b) => (a.shop.eta ?? 99) - (b.shop.eta ?? 99),
    cut: (a, b) => cut(b) - cut(a),
    hot: (a, b) => (b.so ?? 0) - (a.so ?? 0),
    star: (a, b) => (b.r ?? 0) - (a.r ?? 0) || (b.rn ?? 0) - (a.rn ?? 0),
    new: (a, b) => (b.c ?? 0) - (a.c ?? 0),
  };
  const f = by[k];
  return f ? [...l].sort(f) : l;
}

export interface Facets {
  shops: { id: string; name: string; n: number }[];
  zones: { k: Side; t: string; n: number }[];
  tiles: { t: string; n: number }[];
  /** بيها قطع إلها أبعاد */
  dims: boolean;
  off: number;
  low: number;
  high: number;
  /** ارتفاع كل عمود من توزيع الأسعار، 0-1 */
  bars: number[];
}
const BARS = 22;
/** السعر على مقياس نسبي، لأن الفرق بين 1,000 و2,000 مو مثل الفرق بين مليون ومليون وألف */
export const toPos = (p: number, a: number, b: number): number => (b > a ? (Math.log(Math.max(p, a)) - Math.log(a)) / (Math.log(b) - Math.log(a)) : 0);
export const toPrice = (t: number, a: number, b: number): number => {
  const v = Math.exp(Math.log(a) + t * (Math.log(b) - Math.log(a)));
  const u = 10 ** Math.max(2, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / u) * u;
};
export function facets(l: Offer[]): Facets {
  const shops = new Map<string, { id: string; name: string; n: number }>();
  const zones = new Map<Side, number>();
  const tiles = new Map<string, number>();
  let dims = 0;
  let off = 0;
  let low = Infinity;
  let high = 0;
  for (const x of l) {
    const s = shops.get(x.shop.id) ?? { id: x.shop.id, name: x.shop.name, n: 0 };
    s.n++;
    shops.set(s.id, s);
    const z = side(x.shop.area);
    if (z) zones.set(z, (zones.get(z) ?? 0) + 1);
    const t = tileOf(x);
    if (t) tiles.set(t, (tiles.get(t) ?? 0) + 1);
    if (box(x)) dims++;
    if (cut(x)) off++;
    if (x.p > 0) {
      low = Math.min(low, x.p);
      high = Math.max(high, x.p);
    }
  }
  if (!high) low = 0;
  const bars = Array.from({ length: BARS }, () => 0);
  for (const x of l) if (x.p > 0) bars[Math.min(BARS - 1, Math.floor(toPos(x.p, low, high) * BARS))]!++;
  const top = Math.max(1, ...bars);
  return {
    shops: [...shops.values()].sort((a, b) => b.n - a.n),
    zones: (['r', 'k'] as Side[]).flatMap((k) => (zones.has(k) ? [{ k, t: SIDES[k], n: zones.get(k)! }] : [])),
    tiles: [...tiles].map(([t, n]) => ({ t, n })).sort((a, b) => parseInt(a.t) - parseInt(b.t)),
    dims: dims > 3,
    off,
    low,
    high,
    bars: bars.map((b) => b / top),
  };
}
