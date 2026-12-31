// الغرف الجاهزة: كل غرفة مصوّرة من بضاعة المحلات نفسها، ومكان كل قطعة بالصورة محسوب من المشهد
import raw from '@/data/rooms.json';
import { kind, sold, type Catalog } from './catalog';
import type { SectorKey } from './config';
import type { Offer } from './types';

export type View = 'w' | 't' | 'h';
/** القطعة ومكانها: نسبة من عرض الصورة وارتفاعها */
type Dot = [im: string, x: number, y: number];
const DOTS = raw as unknown as Record<string, Partial<Record<View, Dot[]>>>;
/** عرض على ارتفاع كل لقطة */

export const ROOMS: { k: string; s: SectorKey; n: string; t: string }[] = [
  { k: 'salon', s: 'home', n: 'صالة دافية', t: 'جلد كونياك على هيرنغبون بلوط، وضوه يتدلى فوگ الميز.' },
  { k: 'cafe', s: 'trade', n: 'كافيه بغدادي', t: 'طابوق جفقيم، تيرازو، وكاونتر يستقبلك من الباب.' },
  { k: 'bw', s: 'home', n: 'أبيض وأسود', t: 'چسترفيلد كتان على مرمر كرارة، ولونين بس.' },
  { k: 'bed', s: 'home', n: 'غرفة نوم', t: 'سرير منجّد على جوز، ولمبة لكل جهة.' },
  { k: 'office', s: 'trade', n: 'مكتب', t: 'ميز خشب، كرسي مريح، ومكتبة على الحايط.' },
  { k: 'barber', s: 'serve', n: 'صالون حلاقة', t: 'زليج زمردي، كرسيين كلاسيك، ومحطتين بمراية مضيئة.' },
];
export const hasView = (k: string, v: View): boolean => !!DOTS[k]?.[v];

export interface Spot {
  x: Offer;
  /** كم وحدة بالغرفة */
  q: number;
  at: [number, number];
  /** أرضية أو حايط: كميتها على مساحة الزبون */
  area: boolean;
}
/** كل قطعة من أرخص محل عنده منها. all: حتى اللي ما عند أي محل، حتى تنكتب بالتسعيرة */
export function spots(cat: Catalog, k: string, v: View, every = false): Spot[] {
  const out = new Map<string, Spot>();
  const all = DOTS[k]?.w ?? DOTS[k]?.[v] ?? [];
  for (const [im, x, y] of DOTS[k]?.[v] ?? []) {
    if (out.has(im)) continue;
    const o = kind(cat, im);
    if (!o || (!every && !sold(o))) continue;
    const area = !['قطعة', 'طقم'].includes(o.u);
    out.set(im, { x: o, q: area ? 1 : Math.max(1, all.filter((d) => d[0] === im).length), at: [x, y], area });
  }
  return [...out.values()];
}
/** حساب الغرفة: القطع بس، لأن الأرضية والحيطان على مساحة الزبون */
export const total = (l: Spot[]): number => l.reduce((s, p) => s + (p.area ? 0 : p.x.p * p.q), 0);
