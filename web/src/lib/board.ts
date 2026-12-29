// لوحة الأتيليه: القطع والأطقم الجاهزة، تستخدمها صفحة الأتيليه والرئيسية
import { uid } from './base';

export interface Bit {
  id: string;
  k: 'mat' | 'item';
  im: string;
  /** نسبة من عرض اللوحة */
  x: number;
  y: number;
  w: number;
}

export const SETS: { n: string; b: [Bit['k'], string, number, number, number][] }[] = [
  {
    n: 'صالة دافية',
    b: [
      ['mat', 'parq_walnut', 0, 0, 0.42],
      ['mat', 'marble_mosul', 0.44, 0, 0.27],
      ['mat', 'fabric', 0.73, 0, 0.27],
      ['item', 'sofa4', 0.03, 0.3, 0.52],
      ['item', 'chand2', 0.6, 0.08, 0.26],
      ['item', 'arm3', 0.7, 0.34, 0.24],
    ],
  },
  {
    n: 'أبيض وأسود',
    b: [
      ['mat', 'marble_carrara', 0, 0, 0.36],
      ['mat', 'granite', 0.38, 0, 0.3],
      ['mat', 'porc_grey', 0.7, 0, 0.3],
      ['item', 'kitchen', 0.06, 0.24, 0.4],
      ['item', 'stool4', 0.52, 0.32, 0.17],
      ['item', 'door', 0.76, 0.1, 0.18],
    ],
  },
  {
    n: 'كافيه بغدادي',
    b: [
      ['mat', 'brick', 0, 0, 0.34],
      ['mat', 'terrazzo', 0.36, 0, 0.3],
      ['mat', 'slats', 0.68, 0, 0.32],
      ['item', 'coffeebar', 0.04, 0.34, 0.5],
      ['item', 'espresso', 0.58, 0.12, 0.2],
      ['item', 'stool4', 0.74, 0.3, 0.17],
    ],
  },
];
/** الزبون ما غيّر الطقم الجاهز، فنكدر نبدله بلا ما يضيع شي */
export const untouched = (l: { im?: unknown; x?: unknown; w?: unknown }[]): boolean =>
  !l.length || SETS.some((s) => s.b.length === l.length && s.b.every(([, im, x, , w], i) => l[i]!.im === im && l[i]!.x === x && l[i]!.w === w));
export const from = (s: (typeof SETS)[number]): Bit[] => s.b.map(([k, im, x, y, w]) => ({ id: uid('b'), k, im, x, y, w }));
