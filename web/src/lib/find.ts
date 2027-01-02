// البحث بالوصف: يفهم المكان واللون والاستعمال والسعر، ويتحمّل الأخطاء واللهجة
import words_ from '@/data/words.json';
import { DEPTS, SPACES, type Catalog } from './catalog';
import type { DeptKey, Offer, Shop, SpaceKey } from './types';

/** وصف كل مادة مثل ما يحچيه الزبون */
const KW: Record<string, string> = words_;
export const norm = (s: string): string =>
  String(s)
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/گ/g, 'ك')
    .replace(/چ/g, 'ج')
    .replace(/پ/g, 'ب')
    .replace(/ڤ/g, 'ف')
    .replace(/[ًٌٍَُِّْـء]/g, '')
    .replace(/(\d)[,٬](?=\d{3})/g, '$1')
    .replace(/×/g, 'x')
    .toLowerCase();
/* كلمات بنفس المعنى */
const SYN = [
  ['قنفه', 'كنبه', 'كنب', 'اريكه', 'صوفا', 'قنفات', 'تخم', 'طقم قنفات'],
  ['كاشي', 'بلاط', 'سيراميك', 'بورسلين', 'كاشيه'],
  ['مرمر', 'رخام'],
  ['ضوه', 'ضوء', 'اناره', 'اضاءه', 'لايت', 'مصباح', 'لمبه', 'ثريا', 'لمبات', 'اضويه', 'نور'],
  ['سبالت', 'مكيف', 'تبريد', 'سبلت', 'كونديشن'],
  ['دوش', 'شاور', 'سبح'],
  ['حنفيه', 'خلاط', 'صنبور', 'بطاريه'],
  ['صبغ', 'دهان', 'طلاء', 'بويه', 'اصباغ'],
  ['ميز', 'طاوله', 'طربيزه', 'ترابيزه'],
  ['مرايا', 'مرايه', 'مراه', 'مرايات'],
  ['كنتور', 'دولاب', 'خزانه', 'كبت'],
  ['سرير', 'تخت', 'جربايه'],
  ['زوليه', 'سجاد', 'سجاده', 'زوالي', 'موكيت'],
  ['برده', 'ستاره', 'ستائر', 'ستاير'],
  ['تواليت', 'مرحاض', 'مرافق', 'افرنجي'],
  ['ماي', 'ماء', 'مي', 'مويه'],
  ['ثيل', 'عشب', 'نجيل'],
  ['نبته', 'زرع', 'شجره', 'نباتات', 'ورد'],
  ['كيزر', 'سخان'],
  ['شغل', 'عمل', 'دراسه'],
  ['حاسبه', 'كومبيوتر', 'لابتوب'],
  ['سلم', 'درج'],
  ['انبوب', 'بوري', 'بايب', 'ماسوره'],
  ['واير', 'سلك', 'كيبل'],
  ['ثلاجه', 'براد', 'فاترينه'],
  ['ملابس', 'هدوم', 'ازياء'],
  ['قهوه', 'كوفي', 'اسبريسو', 'كابتشينو'],
  ['مظله', 'تنده', 'شمسيه', 'ظل'],
  ['منقله', 'شوايه', 'مشاوي', 'شوي'],
  ['ذهبي', 'نحاسي', 'نحاس', 'ذهب'],
  ['فضي', 'كروم', 'ستيل'],
  ['برتقالي', 'اورنج'],
  ['رصاصي', 'رمادي', 'كري'],
  ['قاطع', 'فاصل', 'بارتشن'],
  ['يافطه', 'لوحه', 'لافته', 'نيون'],
  ['بضاعه', 'منتجات', 'بضايع'],
  ['اطفال', 'جهال', 'اولاد', 'طفل'],
  ['ضيوف', 'خطار'],
  ['شباك', 'نافذه', 'شبابيك'],
  ['شمس', 'حر', 'حراره'],
  ['حرامي', 'سرقه', 'امان', 'حمايه'],
  ['حلويات', 'كيك', 'معجنات'],
  ['مغسله', 'حوض', 'لافابو'],
  ['كاشير', 'محاسبه', 'استقبال', 'ريسبشن'],
  ['رفوف', 'رف', 'ستاند', 'ستاندات'],
  ['خزان', 'تانكي'],
  ['كاونتر', 'بار'],
  ['كامره', 'كاميرا', 'كاميرات'],
].map((g) => g.map(norm));
/* عبارات كاملة تتحوّل لمعنى واحد */
const PH: [RegExp, string][] = [
  [/(ما|م|لا|مو)\s*(ي|ت|ن)?(نزلق|زلق|تزحلق|زحلق|زحلك|نزلك)\S*|(ضد|مقاوم|يمنع|مانع)\s*(لل|ال|ل)?(انزلاق|زلق|تزحلق)|مقاوم انزلاق/g, ' ما_ينزلق '],
  [/(ضد|يمنع|مقاوم|يعزل|عازل|عزل|ما\s*(يدخل|ينزل|يخر|يسرب))\s*(من )?(لل|ال|ل)?(ماي|ماء|مي|مويه|رطوبه|مطر|نضوح|تسريب)/g, ' عازل_ماء '],
  [/(غرفه|غرف)\s*(ال)?(اطفال|طفل|صغار|بيبي)/g, ' @kids '],
  [/(غرفه|غرف)\s*(ال)?نوم/g, ' @bed '],
  [/غرفه\s*(ال)?(معيشه|ضيوف|خطار|جلوس)/g, ' @living '],
  [/(كوفي شوب|كافي شوب|كوفي هاوس)/g, ' @cafe '],
  [/تحت\s*(ال)?درج/g, ' @hall '],
];
const PL: Partial<Record<SpaceKey, string>> = {
  bath: 'حمام حمامات توالت',
  kitchen: 'مطبخ مطابخ',
  living: 'صاله صالات هول معيشه استقبال_بيت ليوان',
  bed: 'نوم',
  hall: 'مدخل ممر',
  roof: 'سطح سطوح تراس',
  garden: 'حديقه حدائق بستان',
  facade: 'واجهه واجهات',
  cafe: 'كافيه كافيهات كافي مقهى كهوه كوفيشوب كافتيريا',
  rest: 'مطعم مطاعم',
  store: 'محل محلي بوتيك دكان سوبرماركت ماركت صيدليه معرض',
  office: 'مكتب مكاتب شركه عياده',
  gym: 'جم نادي رياضه رياضي',
  salon: 'صالون صالونات حلاق حلاقه تجميل',
};
const PLM: Record<string, SpaceKey> = {};
for (const k of Object.keys(PL) as SpaceKey[]) for (const w of PL[k]!.split(' ')) PLM[norm(w)] = k;
const STOP = new Set(
  norm(
    'اريد ابي ابغى احتاج عندي شي شيء حاجة مال مالت حق في من على عن الى هو هي يكون تكون اكون كلش حلو حلوه زين زينة جميل مناسب يناسب شكل لون الوان مكان مكاني و او مع بيه بيها اله الها الي اللي ممكن شنو وين كم سعر بسعر اسعار الف مليون دينار اقل اكثر تحت فوق ميزانية ميزانيتي حدود بحدود لحد بين ل ب ما مو يصير نوع بيت بيتي غرفة غرفتي دور ادور اشتري افضل احسن خلي حتى جدا شويه هذا كل نفس تنفع ينفع يفيد فد وحده واحد يصلح جديد ضد يمنع اعلق اخفي',
  ).split(' '),
);
const pre = ['وال', 'بال', 'فال', 'كال', 'لل', 'ال', 'و', 'ل', 'ب'],
  suf = ['يات', 'ات', 'ين', 'ها', 'نا', 'يه', 'ه', 'ي'];
const cut = (w: string): string[] => {
  const o = [w];
  for (const p of pre)
    if (w.startsWith(p) && w.length - p.length >= 3) {
      o.push(w.slice(p.length));
      break;
    }
  for (const x of [...o])
    for (const f of suf)
      if (x.endsWith(f) && x.length - f.length >= 3) {
        o.push(x.slice(0, -f.length));
        break;
      }
  return [...new Set(o)];
};
const near = (a: string, b: string): boolean => {
  if (Math.abs(a.length - b.length) > 1 || a.length < 4 || b.length < 4) return false;
  let i = 0,
    j = 0,
    d = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++d > 1) return false;
    if (a[i] === b[j + 1] && a[i + 1] === b[j]) {
      i += 2;
      j += 2;
    } else if (a.length > b.length) i++;
    else if (a.length < b.length) j++;
    else {
      i++;
      j++;
    }
  }
  return d + (a.length - i) + (b.length - j) <= 1;
};
/* الجمع يرجع لمفرده */
const ONE: Record<string, string> = {};
'كراسي كرسيين:كرسي ابواب:باب شبابيك:شباك مغاسل:مغسله اسره:سرير نخيل:نخله رفوف:رف مكائن مكاين ماكنات:ماكنه كاميرات:كاميرا اقفال:قفل ميوزه ميوز:ميز لوحات:لوحه عده:عدد'.split(' ').forEach((x, i, a) => {
  const [k, v] = x.split(':') as [string, string | undefined];
  ONE[k] =
    v ||
    a
      .slice(i)
      .find((z) => z.includes(':'))!
      .split(':')[1]!;
});
const words = (t: string): string[] =>
  norm(t)
    .split(/[^\p{L}\p{N}_@.]+/u)
    .filter(Boolean)
    .map((w) => {
      if (ONE[w]) return ONE[w]!;
      const p = pre.find((p) => w.startsWith(p) && ONE[w.slice(p.length)]);
      return p ? ONE[w.slice(p.length)]! : w;
    });
/* فهرس الكلمات لكل منتج: الاسم أهم من الوصف */
const idx = new WeakMap<Offer, Map<string, number>>();
const index = (x: Offer): Map<string, number> => {
  const old = idx.get(x);
  if (old) return old;
  const d = new Map<string, number>();
  const put = (t: string, w: number): void =>
    words(t).forEach((q) =>
      cut(q).forEach((c, i) => {
        const v = w - (i ? 0.6 : 0);
        if ((d.get(c) || 0) < v) d.set(c, v);
      }),
    );
  put(x.n, 6);
  put(x.n.split(' ')[0]!, 7.5);
  put((x.im && KW[x.im]) || '', 3.6);
  put(DEPTS[x.d] ?? '', 3);
  for (const v of x.vs ?? []) put(`${v.o.c ?? ''} ${v.o.s ?? ''}`, 3.4);
  put(x.shop.name, 1.6);
  put(x.shop.area, 1.2);
  idx.set(x, d);
  return d;
};
const syn = (w: string): string[] | null => {
  for (const g of SYN) for (const c of cut(w)) if (g.includes(c) || g.some((z) => cut(z).includes(c) && c.length > 3)) return g;
  return null;
};
const NUM: Record<string, number> = { نص: 0.5, نصف: 0.5, ربع: 0.25, عشره: 10, عشرين: 20, ثلاثين: 30, خمسين: 50, ميه: 100, مليون: 1 };
/* السعر: أقل من 50 ألف، بين 100 و200، بحدود مليون، 25000 */
interface Range {
  lo?: number;
  hi?: number;
  sort?: 'lo';
}
function price(t: string): [string, Range] {
  const n = '(\\d+(?:\\.\\d+)?|نصف?|ربع|عشره|عشرين|ثلاثين|خمسين|ميه)?\\s*(الف|مليون|ملايين)?';
  const val = (a?: string, u?: string): number | null => {
    const v = a == null ? 1 : (NUM[a] ?? +a);
    if (!a && !u) return null;
    return v * (/مليون|ملايين/.test(u || '') ? 1e6 : u === 'الف' ? 1e3 : v < 1000 ? 1e3 : 1);
  };
  let m: RegExpMatchArray | null;
  let r: Range = {};
  if ((m = t.match(new RegExp('بين\\s*' + n + '\\s*(?:و|الى|ل)\\s*' + n)))) {
    const hi = val(m[3], m[4]),
      lo = val(m[1], m[2] || m[4]);
    if (hi && lo) {
      r = { lo, hi };
      t = t.replace(m[0], ' ');
    }
  } else if ((m = t.match(new RegExp('(?:اقل من|تحت ال|تحت|لحد|ما (?:ي|ت)زيد عن|ما يتعدى|ميزاني\\S*|حدود|بحدود)\\s*' + n))) && val(m[1], m[2])) {
    r = { hi: val(m[1], m[2])! * (/حدود|ميزاني/.test(m[0]) ? 1.15 : 1) };
    t = t.replace(m[0], ' ');
  } else if ((m = t.match(new RegExp('(?:اكثر من|فوق ال|فوق)\\s*' + n))) && val(m[1], m[2])) {
    r = { lo: val(m[1], m[2])! };
    t = t.replace(m[0], ' ');
  } else if ((m = t.match(/(?:^|\s)ب?(\d+(?:\.\d+)?)\s*(الف|مليون)/))) {
    r = { hi: val(m[1], m[2])! * 1.1 };
    t = t.replace(m[0], ' ');
  }
  if (/رخيص|ارخص|اقتصادي|مو غالي|سعر\S* (حلو|مناسب|زين)|ارخص/.test(t)) {
    r.sort = 'lo';
    t = t.replace(/مو غالي|(ال)?رخيص\S*|(ال)?ارخص|اقتصادي\S*/g, ' ');
  }
  return [t, r];
}
export const fmtQ = (n: number): string => (n >= 1e6 ? `${+(n / 1e6).toFixed(2)} مليون` : `${Math.round(n / 1e3)} ألف`);
interface Token {
  w: string;
  c: string[];
  s?: string[] | null;
  pl?: SpaceKey;
  fz?: boolean;
}
export interface Found {
  items: Offer[];
  shops: Shop[];
  /** الكلام اسم محل، فالمحلات تطلع أول */
  named: boolean;
  /** البضاعة من محل مكتوب اسمه كامل */
  own: boolean;
  depts: DeptKey[];
  place: SpaceKey | null;
  un: string[];
}
export function find(cat: Catalog, q: string, lim = 60): Found {
  const priced = price(' ' + norm(q) + ' ');
  let t = priced[0];
  const r = priced[1];
  /* مكتوب اسم محل كامل: النتائج من بضاعته بس، وباقي الكلام يدوّر داخلها */
  const said = new Set(t.split(' ').filter(Boolean));
  const own = cat.shops.filter((s) => {
    const n = norm(s.name).split(' ').filter(Boolean);
    return n.length > 1 && n.every((w) => said.has(w));
  });
  if (own.length) {
    const drop = new Set(own.flatMap((s) => norm(`${s.name} ${s.area}`).split(' ')));
    t = ` ${[...said].filter((w) => !drop.has(w)).join(' ')} `;
  }
  const same = own.length ? (x: Offer): Offer[] => [x] : cat.same;
  for (const [a, b] of PH) t = t.replace(a, b);
  let place: SpaceKey | null = null;
  const T: Token[] = [];
  for (const w of words(t)) {
    if (w[0] === '@') {
      place = w.slice(1) as SpaceKey;
      continue;
    }
    const c = cut(w),
      pk = c.map((z) => PLM[z]).find(Boolean);
    if (pk && !place) {
      place = pk;
      T.push({ w, c, pl: pk });
      continue;
    }
    if (c.some((z) => STOP.has(z)) || w.length < 2) continue;
    T.push({ w, c, s: syn(w) });
  }
  const real = T.filter((x) => !x.pl),
    L = own.length ? cat.items.filter((x) => own.includes(x.shop)) : cat.items,
    out: { x: Offer; sc: number }[] = [];
  const hitB = (k: Token, d: Map<string, number>): number => {
    let b = 0;
    for (const c of k.c) b = Math.max(b, d.get(c) || 0);
    if (k.s && b < 5) for (const z of k.s) for (const c of cut(z)) b = Math.max(b, (d.get(c) || 0) * 0.86);
    return b;
  };
  /* التقريب يشتغل بس للكلمة اللي ما إلها أي نتيجة صحيحة */
  for (const k of T) k.fz = !k.pl && !L.some((x) => hitB(k, index(x)));
  for (const x of L) {
    if ((r.hi && x.p > r.hi) || (r.lo && x.p < r.lo)) continue;
    const d = index(x);
    let sc = 0,
      hit = 0;
    for (const k of T) {
      let b = hitB(k, d);
      if (!b && k.fz) for (const [e, v] of d) if (e.length > 3 && ((k.w.length > 3 && e.startsWith(k.w)) || k.c.some((c) => near(c, e)))) b = Math.max(b, v * 0.6);
      if (k.pl) sc += b * 0.35;
      else if (b) {
        hit++;
        sc += b;
      }
    }
    const inP = !!place && !!x.im && SPACES[place].im.includes(x.im);
    if (real.length) {
      const cov = hit / real.length;
      if (cov < (real.length > 2 ? 0.5 : real.length === 2 && !place ? 0.5 : 0.99) && !(cov >= 0.5 && inP)) continue;
      sc *= cov * cov;
    } else if (place) {
      if (!inP) continue;
      sc = 3 - SPACES[place].im.indexOf(x.im ?? '') * 0.05;
    } else if (!own.length && !r.hi && !r.lo && !r.sort) continue;
    if ((x.im === 'glue' || x.im === 'grout' || x.im === 'skirting') && !/لاصق|غرا|صمغ|تروي|فواصل|وزر|حاف|نعل/.test(t)) sc *= 0.5;
    if (inP) sc = sc * 1.35 + 1;
    out.push({ x, sc });
  }
  const top = Math.max(0, ...out.map((o) => o.sc)),
    seen = new Set<string>();
  let l = out
    .filter((o) => o.sc >= top * 0.3)
    .sort((a, b) => (r.sort === 'lo' ? Number(b.sc > top * 0.6) - Number(a.sc > top * 0.6) || a.x.p - b.x.p : b.sc - a.sc || a.x.p - b.x.p))
    .map((o) => o.x);
  l = l
    .filter((x) => {
      const c = same(x),
        k = c[0]!.id;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((x) => {
      const c = same(x);
      return real.some((k) => norm(x.shop.name).includes(k.w)) ? x : !r.lo || c[0]!.p >= r.lo ? c[0]! : x;
    })
    .slice(0, lim);
  const has = (s: string, k: Token): boolean => {
    const W = words(s).flatMap(cut);
    return k.c.some((c) => W.includes(c) || (c.length > 3 && W.some((z) => near(c, z)))) || !!k.s?.some((z) => W.includes(z));
  };
  const names = T.filter((k) => k.w !== 'محلات' && k.w !== 'محل');
  const sh = own.length ? own : names.length ? cat.shops.filter((s) => names.every((k) => has(s.name + ' ' + s.area, k))) : [];
  const by = new Map<string, Shop>();
  l.slice(0, 12).forEach((x) => by.set(x.shop.id, x.shop));
  const dep = (Object.keys(DEPTS) as DeptKey[]).filter((k) => names.length && names.some((q) => has(DEPTS[k], q))).slice(0, 3);
  const un: string[] = [];
  if (place) un.push(SPACES[place].n);
  if (T.some((k) => k.w === 'ما_ينزلق')) un.push('ما ينزلق');
  if (T.some((k) => k.w === 'عازل_ماء')) un.push('ضد الماي');
  if (r.lo) un.push('فوق ' + fmtQ(r.lo));
  if (r.hi) un.push('لحد ' + fmtQ(r.hi));
  if (r.sort) un.push('الأرخص أول');
  return { items: l, shops: sh.length ? sh : [...by.values()].slice(0, 4), named: sh.length > 0, own: own.length > 0, depts: dep, place, un };
}
export const TRY = ['ضوه هادي لكافيه', 'أرضية حمام ما تنزلق', 'كرسي مريح للدراسة', 'شي يبرّد الغرفة', 'رفوف عرض لمحل ملابس', 'قنفة أقل من 700 ألف'];
