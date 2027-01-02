// الكتالوج: محلات العرض، الأقسام بترتيب البناء، والصور والمقاسات
import dimsRaw from '@/data/dims.json';
import pieces from '@/data/pieces.json';
import raw from '@/data/catalog.json';
import { arr, asset, num, obj, str } from './base';
import { isSector, XSEC } from './config';
import type { Choice, DeptKey, Extra, Item, Offer, Shop, SpaceKey, Variant, Zone } from './types';

/** القطع اللي يكدر الاستوديو ينزّلها بالصورة */
const PIECES = new Set<string>(pieces);
export const canTry = (x: { im: string | null }): boolean => !!x.im && PIECES.has(x.im);
/** الأقسام: الأصلية، واللي ينضاف من اللوحة (setDepts) */
export const DEPTS: Record<DeptKey, string> = { ...raw.depts };
/** أماكن الخدمات اللي ما الها قائمة بالاستوديو */
const SERVE: Record<'clinic' | 'nursery' | 'hotel', { n: string; im: string[] }> = {
  clinic: {
    n: 'عيادة',
    im: 'cashier sofa9 ochair desk partition cab3 vanity wc mirror faucet ac cooler heater cer_white porc_grey marble_carrara sheet_green ceiling spot paint_white door smartlock cctv sign clock planter4 plant shelf4 desk3 ochair3 arm4 side3 screen grout skirting balcony'.split(
      ' ',
    ),
  },
  nursery: {
    n: 'روضة',
    im: 'bunk cot kdesk ktoys krug kshelf rug4 paint_color wp_modern rubber grass swing picnic ac cooler heater door smartlock cctv window curtain cushion clock fan spot sign parq_oak plant otto shelf4 pouf wc faucet'.split(
      ' ',
    ),
  },
  hotel: {
    n: 'فندق',
    im: 'bed bed2 bed3 wardrobe side3 lamp3 lamp4 bench2 dresser desk ochair3 tv2 curtain mirror3 mirror ac fridge washer dishwasher shower shower2 wc vanity faucet_brass bathset heater sofa6 sofa8 arm5 coffee4 console cashier chand chand2 marble_beige marble_green parq_walnut rug2 smartlock cctv wallight door2 stairs cooler booth dining art vase5 sign awning'.split(
      ' ',
    ),
  },
};
export const SPACES = { ...raw.spaces, ...SERVE } as Record<SpaceKey, { n: string; im: string[] }>;
const COVER = raw.cover as Record<string, string>;
const WH = raw.wh as unknown as Record<string, [number, number]>;
const CM = raw.cm as Record<string, string>;
export const isDept = (k: unknown): k is DeptKey => typeof k === 'string' && Object.hasOwn(DEPTS, k);
export const isSpace = (k: unknown): k is SpaceKey => typeof k === 'string' && Object.hasOwn(SPACES, k);

export interface Group {
  k: string;
  n: string;
  /** جملة وحدة: شنو بيه */
  t: string;
  l: DeptKey[];
  /** صور الغلاف */
  c: string[];
  /** الطابق: 0 الأرضي، 8 السطح */
  f: number;
}

/** الأقسام بنفس ترتيب شغل البيت: من الأساس لحد الأثاث */
export const GROUPS: Group[] = [
  { k: 'base', n: 'بناء وعزل', t: 'أسمنت، لبخ، عزل، جبس، وعدد الشغل', l: ['plaster', 'insul', 'gyps', 'tools'], c: ['cement', 'bitumen', 'toolbox'], f: 0 },
  {
    k: 'surface',
    n: 'أرضيات وجدران',
    t: 'كاشي، مرمر، باركيه، صبغ، وتكسية',
    l: ['tiles', 'marble', 'clad', 'paint'],
    c: ['glaze', 'marble_carrara', 'paint_color'],
    f: 1,
  },
  { k: 'water', n: 'صحيات وحمامات', t: 'بواري، خلاطات، مغاسل، وشاورات', l: ['plumb', 'bath'], c: ['vanity', 'faucet_brass', 'shower'], f: 2 },
  { k: 'power', n: 'كهرباء وإنارة', t: 'تأسيس، إنارة، طاقة شمسية، وأمان', l: ['elec', 'light', 'power', 'smart'], c: ['chand2', 'solar', 'cctv'], f: 3 },
  { k: 'open', n: 'أبواب ومطابخ', t: 'أبواب، شبابيك، خشب، ومطابخ', l: ['wood', 'alum', 'kitchen'], c: ['door2', 'kitchen', 'window'], f: 4 },
  { k: 'air', n: 'تبريد وأجهزة', t: 'سبالت، سخانات، وأجهزة المطبخ', l: ['cool', 'appl'], c: ['fridge', 'cooker', 'ac'], f: 5 },
  { k: 'home', n: 'أثاث وديكور', t: 'قنفات، غرف نوم، زوالي، وتحف', l: ['decor', 'textile', 'art', 'kids'], c: ['sofa4', 'arm4', 'rug2'], f: 6 },
  { k: 'yard', n: 'خارجي وحدائق', t: 'جلسات، مظلات، ونباتات', l: ['out', 'plants'], c: ['swing', 'palm', 'gset'], f: 8 },
  {
    k: 'pro',
    n: 'تجهيز مشاريع',
    t: 'كافيه، محل، مكتب، صالون، ونادي',
    l: ['cafe', 'shopfit', 'office', 'salon', 'gym'],
    c: ['coffeebar', 'gondola', 'barber2'],
    f: 7,
  },
];
export const BASE_GROUPS = GROUPS.map((g) => ({ ...g, l: [...g.l] }));
/** الأقسام اللي انضافت من اللوحة تدخل بنفس القوائم، فكل صفحة تشوفها بلا ما تدري منين جت */
export function setDepts(l: Extra[]): void {
  const now = l.map((d) => d.k).join() + l.map((d) => d.n + d.g + d.t + d.s.join()).join('|');
  if (now === last) return;
  last = now;
  for (const k of Object.keys(DEPTS)) if (!Object.hasOwn(raw.depts, k)) delete (DEPTS as Record<string, string>)[k];
  XSEC.clear();
  for (const d of l) {
    (DEPTS as Record<string, string>)[d.k] = d.n;
    XSEC.set(d.k, d.s.length ? d.s : ['home', 'trade', 'serve']);
  }
  const has = new Set(BASE_GROUPS.map((g) => g.k));
  GROUPS.splice(
    0,
    GROUPS.length,
    ...BASE_GROUPS.map((g) => ({ ...g, l: [...g.l, ...l.filter((d) => d.g === g.k).map((d) => d.k as DeptKey)] })),
    ...l.filter((d) => !has.has(d.g)).map((d, i): Group => ({ k: d.k, n: d.n, t: d.t || d.n, l: [d.k as DeptKey], c: ['cement'], f: 9 + i })),
  );
}
let last = '';
export const groupOf = (d: DeptKey): Group => GROUPS.find((g) => g.l.includes(d)) ?? GROUPS[0]!;

/** أطول وصف للمادة، نفس حد القاعدة */
export const ABOUT_MAX = 600;
const isIm = (k: unknown): k is string => typeof k === 'string' && Object.hasOwn(WH, k);

export const cleanZones = (v: unknown): Zone[] =>
  arr(v)
    .map(obj)
    .filter((z) => /^([kro]|g:.{2,20}|a:.{2,40})$/.test(String(z.k)))
    .slice(0, 80)
    .map((z): Zone => ({ k: String(z.k), ...(z.f == null ? {} : { f: num(z.f) }) }));
/** كل محل ينقرا من القاعدة ينظّف حقل حقل قبل ما ينعرض */
export function cleanShop(v: unknown, media: string): Shop | null {
  const s = obj(v);
  const id = str(s.id, 40);
  if (!/^[\w-]{1,40}$/.test(id) || !s.name) return null;
  const okPhoto = (p: unknown): string | null => (typeof p === 'string' && media !== '' && p.startsWith(media) && /^shops\/[\w-]+\/[\w-]+$/.test(p.slice(media.length)) ? p : null);
  return {
    id,
    name: str(s.name, 50),
    area: str(s.area, 40),
    phone: str(s.phone, 24),
    hours: str(s.hours, 30),
    fee: num(s.fee),
    min: num(s.min),
    ...(s.eta == null || s.eta === '' ? {} : { eta: num(s.eta, 0, 30) }),
    ...(arr(s.zones).length ? { zones: cleanZones(s.zones) } : {}),
    created: num(s.created),
    sample: s.demo === true,
    items: arr(s.items)
      .map(obj)
      .filter((x) => isDept(x.d))
      .slice(0, 500)
      .map((x, i): Item => {
        const it: Item = {
          id: str(x.id || `${id}p${i}`, 60),
          n: str(x.n, 70),
          d: x.d as DeptKey,
          p: num(x.p),
          u: str(x.u || 'قطعة', 14),
          im: isIm(x.im) ? x.im : null,
          ph: okPhoto(x.ph),
        };
        if (num(x.h) > 0) it.h = num(x.h, 1, 600);
        const ab = str(x.ab, ABOUT_MAX).trim();
        if (ab) it.ab = ab;
        if (x.st != null && x.st !== '') it.st = num(x.st);
        if (num(x.rn) > 0) {
          it.r = num(x.r, 0, 5);
          it.rn = num(x.rn);
        }
        if (num(x.c) > 0) it.c = num(x.c);
        if (num(x.w) > it.p) it.w = num(x.w);
        if (num(x.so) > 0) it.so = num(x.so);
        const sc = arr(x.sc).filter(isSector);
        if (sc.length) it.sc = sc;
        const xp = arr(x.xp)
          .map(okPhoto)
          .filter((p): p is string => !!p)
          .slice(0, 6);
        if (xp.length) it.xp = xp;
        if (Array.isArray(x.vs))
          it.vs = x.vs
            .map(obj)
            .filter((v) => /^[\w-]{1,40}$/.test(String(v.id)))
            .slice(0, 60)
            .map((v): Variant => {
              const o = obj(v.o);
              const hex = str(o.x, 7);
              const ph = okPhoto(v.ph);
              return {
                id: str(v.id, 40),
                o: { ...(o.c ? { c: str(o.c, 24) } : {}), ...(/^#[0-9a-f]{6}$/.test(hex) ? { x: hex } : {}), ...(o.s ? { s: str(o.s, 24) } : {}) },
                p: num(v.p),
                ...(v.st != null ? { st: num(v.st) } : {}),
                ...(ph ? { ph } : {}),
                ...(num(v.w) > num(v.p) ? { w: num(v.w) } : {}),
              };
            });
        return it;
      }),
  };
}

/* محلات العرض: أسعارها ووقت توصيلها وتنزيلاتها للعرض. التقييم والمبيعات ما تنكتب لها أبداً */
const ETA = [2, 1, 1, 3, 1, 7, 7, 5, 2, 3, 1, 4, 7, 2, 5, 1, 5, 1, 3, 2];
const WAS: Record<string, number> = { s9p66: 1.18, s1p9: 1.15, s3p24: 1.25, s6p0: 1.12, s18p0: 1.1, s10p1: 1.15, s9p92: 1.2, s5p8: 1.12, s2p7: 1.1, s9p74: 1.15, s14p0: 1.12, s3p20: 1.2 };
const round = (n: number): number => Math.round(n / 1000) * 1000;
export const SAMPLES: Shop[] = raw.shops.map((s, j) => ({
  ...s,
  created: 0,
  sample: true,
  local: true,
  eta: ETA[j] ?? 3,
  items: (s.items as unknown as [string, DeptKey, number, string, string][]).map(([n, d, p, u, im], i) => {
    const id = `${s.id}p${i}`;
    const w = WAS[id] ? round(p * WAS[id]) : 0;
    return { id, n, d, p, u, im, ph: null, ...(w > p ? { w } : {}) };
  }),
}));

export interface Catalog {
  shops: Shop[];
  items: Offer[];
  /** الأقسام اللي بيها بضاعة هسه، وكل قسم بفروعه اللي بيها بضاعة بس */
  groups: Group[];
  /** الأماكن اللي إلها بضاعة */
  spaces: Set<SpaceKey>;
  /** أكو مادة نازل سعرها */
  off: boolean;
  /** كل مادة، وكل لون ومقاس منها */
  byId: Map<string, Offer>;
  /** ألوان ومقاسات المادة، كل واحد مادة كاملة بسعرها وصورتها */
  kids: Map<string, Offer[]>;
  /** نفس المادة عند كل المحلات، من الأقل سعراً */
  same: (x: Offer) => Offer[];
}

export const optText = (o: Choice | undefined): string => [o?.c, o?.s].filter(Boolean).join('، ');
/** لون أو مقاس كأنه مادة كاملة: اللي ما عنده ياخذه من أصله */
function kid(x: Offer, v: Variant): Offer {
  const { vs: _vs, w: _w, st: _st, r: _r, rn: _rn, xp: _xp, so: _so, ...base } = x;
  void [_vs, _w, _st, _r, _rn, _xp, _so];
  const t = optText(v.o);
  return { ...base, id: v.id, par: x.id, o: v.o, n: `${x.n.slice(0, 68 - t.length).trim()}، ${t}`, p: v.p, ...(v.st === undefined ? {} : { st: v.st }), ...(v.w ? { w: v.w } : {}), ...(v.ph ? { ph: v.ph, im: null } : {}) };
}
/** أسعار ألوانها تفرق، فالبطاقة تكتب «من» */
export const ranged = (x: Offer): boolean => !!x.vs?.some((v) => v.p !== x.p);

const nums = (n: string): string => (n.match(/\d+([./×]\d+)*/g) ?? []).join();
const fold = (n: string): string =>
  n
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[\u064b-\u0652ـ\s]/g, '');
/* نفس المادة عند محلين. محلات العرض نعرف بضاعتها فتكفي الصورة والمقاس، أما المحل الحقيقي يمكن ياخذ صورة من المكتبة
   لمادة غيرها، فلازم الاسم نفسه حتى ما تختفي بضاعته ورا بضاعة غيره. واللي إلها ألوان تبقى وحدها */
const key = (x: Offer): string => (!x.im || x.vs || x.par ? x.id : x.shop.sample ? `${x.im}|${x.u}|${nums(x.n)}` : `${x.im}|${x.u}|${fold(x.n)}`);

export function build(live: Shop[], hideSamples: boolean): Catalog {
  /* الخادم يرسل المحلات مرتبة مثل ما رتبتها اللوحة */
  const ids = new Set(live.map((s) => s.id));
  const shops = [...live, ...(hideSamples ? [] : SAMPLES.filter((s) => !ids.has(s.id)))];
  const items: Offer[] = shops.flatMap((shop) => shop.items.map((x) => ({ ...x, shop })));
  const kids = new Map<string, Offer[]>();
  for (const x of items) if (x.vs) kids.set(x.id, x.vs.map((v) => kid(x, v)));
  const groups = new Map<string, Offer[]>();
  for (const x of items) {
    const g = groups.get(key(x));
    if (g) g.push(x);
    else groups.set(key(x), [x]);
  }
  for (const g of groups.values()) g.sort((a, b) => a.p - b.p);
  const ds = new Set(items.map((x) => x.d));
  return {
    shops,
    items,
    /* قبل ما توصل البضاعة كل الأقسام تبين، وبعدها اللي بيها بضاعة بس */
    groups: items.length ? GROUPS.map((g) => ({ ...g, l: g.l.filter((d) => ds.has(d)) })).filter((g) => g.l.length) : GROUPS,
    spaces: new Set((Object.keys(SPACES) as SpaceKey[]).filter((k) => !items.length || items.some((x) => inSpace(x, k)))),
    off: items.some((x) => !!x.w && x.w > x.p),
    byId: new Map([...items, ...[...kids.values()].flat()].map((x) => [x.id, x])),
    kids,
    same: (x) => groups.get(key(x)) ?? [x],
  };
}

/** صنف ما عند أي محل هسه: اسمه ووحدته وقسمه بس، حتى ينكتب بالتسعيرة. بلا سعر وبلا محل */
const NOSHOP: Shop = { id: '', name: '', area: '', phone: '', hours: '', fee: 0, min: 0, created: 0, sample: true, items: [] };
const KIND = new Map<string, Offer>();
for (const s of SAMPLES) for (const { n, d, u, im } of s.items) if (im && !KIND.has(im)) KIND.set(im, { id: `x-${im}`, n, d, p: 0, u, im, ph: null, shop: NOSHOP });
export const sold = (x: Offer): boolean => x.shop !== NOSHOP;
/** الأرخص من هذا الصنف، وإذا ماكو يرجع اسمه بس */
export const kind = (cat: Catalog, im: string): Offer | undefined => cat.items.filter((x) => x.im === im && x.st !== 0).sort((a, b) => a.p - b.p)[0] ?? KIND.get(im);

/** نفس المواد من هاي القائمة بس (بعد الفلترة): كل مادة مرة وحدة وبأقل سعر بيها */
export function lowest(cat: Catalog, list: Offer[]): Offer[] {
  const best = new Map<string, Offer>();
  for (const x of list) {
    const k = cat.same(x)[0]?.id ?? x.id;
    const b = best.get(k);
    if (!b || x.p < b.p) best.set(k, x);
  }
  return [...best.values()];
}
/** قائمة بلا تكرار: كل مادة مرة وحدة وبأقل سعر */
export function uniq(cat: Catalog, list: Offer[]): Offer[] {
  const seen = new Set<string>();
  return list.flatMap((x) => {
    const best = cat.same(x)[0] ?? x;
    if (seen.has(best.id)) return [];
    seen.add(best.id);
    return [best];
  });
}

const DS: Partial<Record<SpaceKey, DeptKey[]>> = {
  living: ['decor', 'wood', 'paint', 'textile', 'light'],
  kitchen: ['kitchen'],
  bath: ['plumb'],
  garden: ['out'],
  roof: ['out'],
  facade: ['marble', 'alum'],
  structure: ['plaster', 'insul', 'tools'],
  cafe: ['cafe'],
  rest: ['cafe'],
  store: ['shopfit'],
  office: ['office'],
  salon: ['salon'],
  gym: ['gym'],
  nursery: ['kids'],
};
export const inSpace = (x: Item, k: SpaceKey): boolean => (x.im ? SPACES[k].im.includes(x.im) : (DS[k] ?? []).includes(x.d));
export function guessSpace(x: Item): SpaceKey {
  const keys = Object.keys(SPACES) as SpaceKey[];
  const near = keys.find((k) => ['structure', 'garden', 'bath', 'kitchen', 'facade'].includes(k) && inSpace(x, k) && !['decor', 'elec', 'wood'].includes(x.d));
  return near ?? keys.find((k) => inSpace(x, k)) ?? 'living';
}

/* الصور: img/q كاملة، img/s نص الحجم للقوائم */
export const photo = (x: { im: string | null; ph?: string | null }): string => x.ph ?? asset(`img/q/${x.im ?? 'cement'}.webp`);
export const thumb = (x: { im: string | null; ph?: string | null }): string => x.ph ?? asset(`img/s/${x.im ?? 'cement'}.webp`);
export const srcSet = (x: { im: string | null; ph?: string | null }): string | undefined => (x.ph ? undefined : `${thumb(x)} 1x, ${photo(x)} 2x`);
export const dims = (im: string | null): [number, number] => (im && WH[im]) || [400, 400];
/** صورة المنتج بالاستوديو: نفس الخلفية ونفس الضوه لكل البضاعة. ns نص الحجم */
export const plain = (x: { im: string | null; ph?: string | null }, small = false): string => x.ph ?? asset(`img/${small ? 'ns' : 'n'}/${x.im ?? 'cement'}.webp`);
export const plainSet = (x: { im: string | null; ph?: string | null }): string | undefined => (x.ph ? undefined : `${plain(x, true)} 360w, ${plain(x)} 720w`);
/** صورة المنتج بمشهد قسمه: حايط وأرضية وشمس حقيقية. gs نص الحجم */
export const shot = (x: { im: string | null; ph?: string | null }, small = false): string => x.ph ?? asset(`img/${small ? 'gs' : 'g'}/${x.im ?? 'cement'}.webp`);
export const shotSet = (x: { im: string | null; ph?: string | null }): string | undefined => (x.ph ? undefined : `${shot(x, true)} 432w, ${shot(x)} 864w`);
/** القطع اللي إلها مجسم: تندار بالصفحة، واللي توگف على أرض أو حايط تنزل بغرفة الزبون */
const R3 = new Set<string>(raw.r3);
export const canTurn = (x: { im: string | null; ph: string | null }): boolean => !x.ph && !!x.im && R3.has(x.im);
export const cover = (d: DeptKey): string => COVER[d] ?? 'cement';
/** ارتفاع القطعة بالسنتيمتر، والمواد اللي تنباع بالمتر أو الكيس ما الها ارتفاع */
export function height(x: Item): number | null {
  if (x.h) return x.h;
  const t = x.im ? CM[x.im] : undefined;
  return t && !t.endsWith('s') ? parseInt(t, 10) : null;
}
/** عرض، عمق، ارتفاع بالسنتيمتر، من المجسم نفسه. للقطع بس، والمواد ما الها أبعاد وحدة */
const BOX = dimsRaw as unknown as Record<string, [number, number, number]>;
export function box(x: Item): [number, number, number] | null {
  const b = x.im && !x.ph ? BOX[x.im] : undefined;
  if (!b) return null;
  const k = x.h ? x.h / b[2] : 1;
  return [Math.round(b[0] * k), Math.round(b[1] * k), Math.round(b[2] * k)];
}
/** مقاس البلاطة مثل ما مكتوب باسمها: 60×60 */
export const tileOf = (x: Item): string | null => (x.d === 'tiles' ? (/\d+×\d+/.exec(x.n)?.[0] ?? null) : null);
/** وين توگف القطعة: معلّقة من السقف، على الحايط، لو على الأرض */
export function place(x: { im: string | null }): 'hang' | 'wall' | 'floor' {
  const t = x.im ? CM[x.im] : undefined;
  return t?.endsWith('h') ? 'hang' : t?.endsWith('w') ? 'wall' : 'floor';
}
/** ارتفاعها على الرف نسبة لأطول قطعة. الجذر يقرّب الفرق حتى الصغير ينشاف */
export function tall(x: Item): number {
  const h = height(x);
  return h ? Math.round(100 * Math.max(0.42, Math.min(1, (h / 215) ** 0.42))) / 100 : 0.52;
}
/** درجة البلاطة: كل منتج ياخذ وحدة من ثلاث درجات من لون قسمه، وتبقى نفسها دائماً */
export function shade(x: { im: string | null; id: string }): number {
  let h = 7;
  for (const c of x.im ?? x.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 3;
}
/** شكل المحل من جوّا: محلات العرض إلها صورتها، والمحل الجديد ياخذ شكل أكثر قسم يبيعه */
const LOOK = new Map<DeptKey, string>(SAMPLES.map((s) => [s.items[0]!.d, s.id]));
for (const [d, k] of [
  ['clad', 's8'],
  ['insul', 's4'],
  ['gyps', 's4'],
  ['tools', 's4'],
  ['bath', 's5'],
  ['light', 's3'],
  ['kitchen', 's6'],
  ['textile', 's9'],
  ['art', 's9'],
  ['plants', 's10'],
] as [DeptKey, string][])
  if (!LOOK.has(d)) LOOK.set(d, k);
export const lookOf = (d: DeptKey | undefined): string => (d && LOOK.get(d)) || 'new';
export function look(s: Shop): string {
  if (s.sample) return s.id;
  const m = new Map<DeptKey, number>();
  for (const x of s.items) m.set(x.d, (m.get(x.d) ?? 0) + 1);
  return lookOf([...m].sort((a, b) => b[1] - a[1])[0]?.[0]);
}
/** واجهة المحل من برّا: محلات العرض إلها صورتها، والباقي ياخذ واجهة أكثر قسم يبيعه */
export const facade = (s: Shop): string => asset(`img/f/${look(s)}.webp`);
/** خامة كاملة للأرضيات، وصغيرة للأزرار */
export const texture = (k: string, small = false): string => asset(`img/x/${k}${small ? '-s' : ''}.webp`);
/** أكثر قسمين بالمحل، حتى ينعرف شنو يبيع */
export function shopKind(s: Shop): string {
  const m = new Map<DeptKey, number>();
  for (const x of s.items) m.set(x.d, (m.get(x.d) ?? 0) + 1);
  return [...m]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([d]) => DEPTS[d])
    .join('، ');
}
