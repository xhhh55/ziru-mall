// قائمة تجهيز لكل مكان: التشطيب محسوب على المساحة بمعدلات الحاسبة، والقطع بعدد يناسبها
import { plan, RULES } from './calc';
import type { Catalog } from './catalog';
import type { Offer, SpaceKey } from './types';

/** القطعة، أقل عدد، وكل كم متر مربع تزيد وحدة */
type Piece = [im: string, n: number, per?: number];
interface Kit {
  /** مساحة البداية، وأقل وأعلى مساحة */
  m: [at: number, lo: number, hi: number];
  floor: string;
  wall: string;
  ceil: string;
  l: Piece[];
}
const KITS: Partial<Record<SpaceKey, Kit>> = {
  living: {
    m: [24, 10, 80],
    floor: 'parq_oak',
    wall: 'paint_white',
    ceil: 'ceiling',
    l: [
      ['sofa7', 1],
      ['arm4', 2],
      ['coffee2', 1],
      ['rug5', 1],
      ['tv2', 1],
      ['lamp2', 1],
      ['curtain', 1, 16],
      ['ac', 1, 28],
    ],
  },
  kitchen: {
    m: [14, 6, 40],
    floor: 'porc_grey',
    wall: 'cer_white',
    ceil: 'paint_white',
    l: [
      ['kitchen', 1],
      ['fridge', 1],
      ['cooker', 1],
      ['hood', 1],
      ['dishwasher', 1],
      ['faucet', 1],
      ['stool', 2],
      ['pend4', 2],
    ],
  },
  bath: {
    m: [6, 3, 20],
    floor: 'terrazzo',
    wall: 'glaze',
    ceil: 'ceiling',
    l: [
      ['vanity', 1],
      ['wc', 1],
      ['shower', 1],
      ['faucet_brass', 1],
      ['mirror', 1],
      ['heater', 1],
      ['wallight', 2],
    ],
  },
  bed: {
    m: [20, 9, 50],
    floor: 'parq_walnut',
    wall: 'paint_color',
    ceil: 'ceiling',
    l: [
      ['bed3', 1],
      ['side3', 2],
      ['lamp3', 2],
      ['wardrobe', 1],
      ['dresser', 1],
      ['rug3', 1],
      ['curtain', 1, 16],
      ['ac', 1, 28],
    ],
  },
  kids: {
    m: [16, 8, 40],
    floor: 'parq_oak',
    wall: 'paint_color',
    ceil: 'paint_white',
    l: [
      ['bunk', 1],
      ['kdesk', 1],
      ['ktoys', 1],
      ['kshelf', 1],
      ['krug', 1],
      ['curtain', 1, 16],
      ['ac', 1, 28],
    ],
  },
  hall: {
    m: [12, 4, 40],
    floor: 'marble_beige',
    wall: 'paint_white',
    ceil: 'ceiling',
    l: [
      ['door2', 1],
      ['console2', 1],
      ['mirror3', 1],
      ['bench2', 1],
      ['rack2', 1],
      ['pendant', 1, 12],
      ['planter3', 1],
    ],
  },
  roof: {
    m: [40, 15, 200],
    floor: 'interlock',
    wall: '',
    ceil: '',
    l: [
      ['pergola', 1, 40],
      ['outset', 1, 40],
      ['grill', 1],
      ['planter', 2, 15],
      ['solar', 4, 8],
      ['tank', 1],
    ],
  },
  garden: {
    m: [50, 15, 300],
    floor: 'grass',
    wall: '',
    ceil: '',
    l: [
      ['gset', 1, 50],
      ['swing', 1],
      ['palm', 1, 30],
      ['planter2', 2, 25],
      ['gardenlight', 2, 12],
      ['fountain', 1],
    ],
  },
  facade: {
    m: [60, 20, 300],
    floor: 'stone',
    wall: '',
    ceil: '',
    l: [
      ['door2', 1],
      ['window', 2, 20],
      ['slamp', 2, 20],
      ['smartlock', 1],
      ['cctv', 2, 40],
    ],
  },
  cafe: {
    m: [60, 20, 300],
    floor: 'terrazzo',
    wall: 'brick',
    ceil: 'paint_white',
    l: [
      ['coffeebar', 1],
      ['espresso', 1],
      ['showcase', 1],
      ['cafeset', 3, 9],
      ['booth', 1, 25],
      ['stool4', 3, 15],
      ['pend4', 3, 10],
      ['menub', 1],
      ['sign', 1],
      ['ac', 1, 28],
    ],
  },
  rest: {
    m: [100, 30, 400],
    floor: 'porc_grey',
    wall: 'paint_white',
    ceil: 'ceiling',
    l: [
      ['dtable', 3, 9],
      ['dchair', 12, 2.25],
      ['booth', 1, 30],
      ['pendant2', 2, 12],
      ['cashier', 1],
      ['cooker', 1, 100],
      ['hood', 1, 100],
      ['fridge', 1, 80],
      ['dishwasher', 1],
      ['sign', 1],
      ['ac', 1, 28],
    ],
  },
  store: {
    m: [50, 15, 300],
    floor: 'porc_beige',
    wall: 'paint_white',
    ceil: 'ceiling',
    l: [
      ['gondola', 2, 9],
      ['rack', 1, 15],
      ['cashier', 1],
      ['mirror', 1, 30],
      ['track', 2, 8],
      ['sign', 1],
      ['cctv', 2, 30],
      ['ac', 1, 28],
    ],
  },
  office: {
    m: [50, 12, 300],
    floor: 'parq_smoked',
    wall: 'paint_white',
    ceil: 'ceiling',
    l: [
      ['desk3', 1, 8],
      ['ochair3', 1, 8],
      ['meeting', 1, 80],
      ['shelf4', 1, 18],
      ['partition', 1, 40],
      ['spot', 4, 3],
      ['cooler', 1, 80],
      ['ac', 1, 28],
    ],
  },
  salon: {
    m: [40, 15, 200],
    floor: 'terrazzo',
    wall: 'zellige',
    ceil: 'paint_white',
    l: [
      ['barber2', 2, 10],
      ['station', 2, 10],
      ['arm7', 2, 20],
      ['cashier', 1],
      ['globe', 3, 8],
      ['washer', 1],
      ['heater', 1],
      ['sign', 1],
      ['ac', 1, 28],
    ],
  },
  gym: {
    m: [120, 40, 600],
    floor: 'rubber',
    wall: 'paint_color',
    ceil: 'paint_white',
    l: [
      ['treadmill', 2, 25],
      ['bike', 2, 30],
      ['bench', 1, 30],
      ['dumbbell', 1, 80],
      ['mirror', 2, 20],
      ['track', 3, 12],
      ['cooler', 1, 100],
      ['cctv', 2, 50],
      ['sign', 1],
      ['ac', 1, 28],
    ],
  },
  clinic: {
    m: [60, 20, 300],
    floor: 'porc_grey',
    wall: 'paint_white',
    ceil: 'ceiling',
    l: [
      ['cashier', 1],
      ['sofa9', 1, 25],
      ['desk', 1, 40],
      ['ochair', 1, 40],
      ['partition', 1, 40],
      ['vanity', 1, 40],
      ['spot', 4, 3],
      ['cooler', 1],
      ['smartlock', 1],
      ['sign', 1],
      ['ac', 1, 28],
    ],
  },
  nursery: {
    m: [80, 25, 400],
    floor: 'rubber',
    wall: 'paint_color',
    ceil: 'paint_white',
    l: [
      ['kdesk', 6, 5],
      ['ktoys', 1, 30],
      ['kshelf', 1, 30],
      ['krug', 1, 25],
      ['cot', 1, 40],
      ['cooler', 1],
      ['cctv', 2, 40],
      ['swing', 1],
      ['sign', 1],
      ['ac', 1, 28],
    ],
  },
  hotel: {
    m: [28, 14, 80],
    floor: 'parq_walnut',
    wall: 'paint_white',
    ceil: 'ceiling',
    l: [
      ['bed2', 1],
      ['side3', 2],
      ['lamp4', 2],
      ['wardrobe', 1],
      ['desk', 1],
      ['ochair3', 1],
      ['tv2', 1],
      ['mirror3', 1],
      ['curtain', 1, 16],
      ['fridge', 1],
      ['smartlock', 1],
      ['ac', 1, 28],
    ],
  },
};
export const hasKit = (k: SpaceKey): boolean => !!KITS[k];
export const span = (k: SpaceKey): Kit['m'] => KITS[k]?.m ?? [30, 5, 200];

export interface KitRow {
  key: string;
  /** شنو دورها: الأرضية، لاصق… فارغ للقطع */
  why: string;
  x: Offer;
  q: number;
}
/** الأرخص من كل مادة موجودة. اللي ما عند أي محل ما ينكتب */
export function kit(cat: Catalog, k: SpaceKey, m: number): { base: KitRow[]; pieces: KitRow[] } {
  const c = KITS[k];
  if (!c) return { base: [], pieces: [] };
  /* الفراغ على نسبة 4 على 3، بباب وشباك، وارتفاع 3 متر */
  const l = Math.sqrt((m * 4) / 3);
  const base = plan(cat, { l, w: m / l, h: 3, doors: 1, wins: Math.max(1, Math.round(m / 25)) }, { floor: c.floor, wall: c.wall, ceil: c.ceil }, RULES).map((r) => ({
    key: r.key,
    why: r.why,
    x: r.offers[0]!,
    q: r.q,
  }));
  const pieces = c.l.flatMap(([im, n, per]): KitRow[] => {
    const x = cat.items.filter((i) => i.im === im && i.st !== 0).sort((a, b) => a.p - b.p)[0];
    return x ? [{ key: im, why: '', x, q: per ? Math.max(n, Math.round(m / per)) : n }] : [];
  });
  return { base, pieces };
}
