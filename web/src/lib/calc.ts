import { cnt, qty } from './base';
import { kind, type Catalog } from './catalog';
import type { Offer } from './types';

export interface Room {
  l: number;
  w: number;
  h: number;
  doors: number;
  wins: number;
}
/** أرقام الصرف: معدلات شائعة، والزبون يعدلها حسب شغله */
export interface Rules {
  /** هدر القص والكسر % */
  waste: number;
  /** لاصق كغم لكل م² */
  glue: number;
  /** ترويبة كغم لكل م² */
  grout: number;
  /** اللتر يغطي كم م² بالوجه الواحد */
  paint: number;
  coats: number;
  /** معجون كغم لكل م² */
  putty: number;
}
export const RULES: Rules = { waste: 10, glue: 5, grout: 0.5, paint: 10, coats: 2, putty: 1.5 };
export const DOOR = 0.9 * 2.1;
export const WIN = 1.2 * 1.2;

export const FLOOR = [
  'porc_grey',
  'porc_beige',
  'woodtile',
  'cotto',
  'terrazzo',
  'marble_mosul',
  'marble_beige',
  'marble_carrara',
  'granite',
  'parq_oak',
  'parq_walnut',
  'parq_smoked',
  'parq_herring',
  'microcement',
  'interlock',
];
export const WALL = ['paint_white', 'paint_color', 'cer_white', 'glaze', 'zellige', 'brick', 'slats', 'stone', 'microcement'];
export const CEIL = ['', 'paint_white', 'ceiling'];

export const areas = (r: Room): { floor: number; walls: number; ceil: number } => ({ floor: r.l * r.w, walls: Math.max(0, 2 * (r.l + r.w) * r.h - r.doors * DOOR - r.wins * WIN), ceil: r.l * r.w });

export interface Row {
  key: string;
  why: string;
  need: string;
  /** عدد الوحدات اللي تنشترى */
  q: number;
  /** نفس المادة من كل المحلات، الأرخص أول */
  offers: Offer[];
}
const pick = (cat: Catalog, im: string): Offer[] => cat.items.filter((x) => x.im === im && x.st !== 0).sort((a, b) => a.p - b.p);
const r1 = (n: number): string => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
/** «9 لتر» أو «25 كغم» من اسم المادة: حجم العبوة */
const size = (x: Offer | undefined, unit: string, or: number): number => Number(new RegExp(`(\\d+(?:\\.\\d+)?) ?${unit}`).exec(x?.n ?? '')?.[1]) || (x?.u === unit ? 1 : or);

/** every: حتى المواد اللي ما عند أي محل تنحسب كميتها، بلا سعر */
export function plan(cat: Catalog, room: Room, k: { floor: string; wall: string; ceil: string }, u: Rules, every = false): Row[] {
  const get = (im: string): Offer[] => {
    const l = pick(cat, im);
    const x = l.length || !every ? undefined : kind(cat, im);
    return x ? [x] : l;
  };
  const a = areas(room);
  const rows: Row[] = [];
  const put = (key: string, im: string, why: string, need: string, q: number): void => {
    const offers = get(im);
    if (offers.length && q > 0) rows.push({ key, why, need, q: Math.ceil(q - 1e-9), offers });
  };
  const waste = 1 + u.waste / 100;
  let glued = 0;
  const cover = (key: string, im: string, m: number, why: string): void => {
    const x = get(im)[0];
    if (!x) return;
    put(key, im, why, `${r1(m)} م² وزايد ${u.waste}% للقص`, m * waste);
    if (x.d === 'tiles' || (x.d === 'marble' && im !== 'stone')) glued += m;
  };
  let painted = 0;
  const paint = (key: string, im: string, m: number, why: string): void => {
    if (!get(im).length) return;
    const l = (m * u.coats) / u.paint;
    put(key, im, why, `${r1(m)} م²، ${cnt(u.coats, 'وجه واحد', 'وجهين', 'وجوه', 'وجه')}، يعني ${r1(l)} لتر`, l / size(get(im)[0], 'لتر', 9));
    painted += m;
  };
  if (k.floor) cover('floor', k.floor, a.floor, 'الأرضية');
  if (k.wall.startsWith('paint')) paint('wall', k.wall, a.walls, 'الحيطان');
  else if (k.wall) cover('wall', k.wall, a.walls, 'الحيطان');
  if (k.ceil === 'ceiling') put('ceil', 'ceiling', 'السقف', `${r1(a.ceil)} م²`, a.ceil);
  else if (k.ceil) paint('ceil', k.ceil, a.ceil, 'السقف');
  if (glued) {
    put('glue', 'glue', 'لاصق', `${r1(glued)} م²، ${r1(u.glue)} كغم للمتر`, (glued * u.glue) / size(get('glue')[0], 'كغم', 25));
    put('grout', 'grout', 'ترويبة', `${r1(glued)} م²، ${r1(u.grout)} كغم للمتر`, (glued * u.grout) / size(get('grout')[0], 'كغم', 5));
  }
  if (painted) {
    put('putty', 'putty', 'معجون', `${r1(painted)} م²، ${r1(u.putty)} كغم للمتر`, (painted * u.putty) / size(get('putty')[0], 'كغم', 15));
    put('primer', 'primer', 'أساس', `${r1(painted)} م² وجه واحد`, painted / u.paint / size(get('primer')[0], 'لتر', 9));
    put('roller', 'roller', 'رولة', 'وحدة تكفي', 1);
  }
  return rows;
}

/** حساب مادة وحدة لمساحة وحدة: بلاط وباركيه ويا الهدر، وصبغ بوجهين. المادة اللي ما تنحسب بالمساحة ترجع فارغة */
export function need(x: Offer, m: number, waste: number): { kind: 'floor' | 'wall'; q: number; text: string; extra: string } | null {
  if (x.d === 'paint' && /لتر/.test(x.n)) {
    const l = (m * RULES.coats) / RULES.paint;
    const q = Math.max(1, Math.ceil(l / size(x, 'لتر', 9) - 1e-9));
    return { kind: 'wall', q, text: qty(q, x.u), extra: `بوجهين، يعني ${r1(l)} لتر` };
  }
  if (x.u !== 'م²') return null;
  const q = Math.ceil(m * (1 + waste / 100) - 1e-9);
  return { kind: ['clad', 'insul'].includes(x.d) || WALL.includes(x.im ?? '') ? 'wall' : 'floor', q, text: qty(q, x.u), extra: `و${waste}% هدر للقص والكسر` };
}
