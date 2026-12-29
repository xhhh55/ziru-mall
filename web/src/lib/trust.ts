// الثقة: الشارات، التقييم، وقت التوصيل، والكرخ والرصافة. كله من بيانات حقيقية، والفارغ يبقى فارغ
import { cnt, day } from './base';
import { DEPTS, type Catalog } from './catalog';
import { norm } from './find';
import type { DeptKey, Item, Offer, Shop } from './types';

const DAY = 864e5;
/** المادة تبقى جديدة 3 أسابيع من يوم ما نزلها المحل */
const NEW = 21 * DAY;
/** أقل من هالعدد ما ينگال عليها الأكثر مبيعاً */
const HOT = 3;

export const cut = (x: Item): number => (x.w && x.w > x.p ? Math.round((1 - x.p / x.w) * 100) : 0);

/** أكثر 3 مواد انباعت بكل قسم، من الطلبات اللي وصلت */
const tops = new WeakMap<Catalog, Set<string>>();
export function best(cat: Catalog): Set<string> {
  let s = tops.get(cat);
  if (!s) {
    s = new Set();
    for (const d of Object.keys(DEPTS) as DeptKey[])
      for (const x of cat.items
        .filter((y) => y.d === d && (y.so ?? 0) >= HOT)
        .sort((a, b) => b.so! - a.so!)
        .slice(0, 3))
        s.add(x.id);
    tops.set(cat, s);
  }
  return s;
}

export interface Tag {
  k: 'cut' | 'hot' | 'new';
  t: string;
}
/** شارة وحدة لكل بطاقة، الأهم أول */
export function tag(cat: Catalog, x: Offer, now: number): Tag | null {
  const c = cut(x);
  if (c >= 5) return { k: 'cut', t: `خصم ${c}%` };
  if (best(cat).has(x.id)) return { k: 'hot', t: 'الأكثر مبيعاً' };
  if (x.c && now - x.c < NEW) return { k: 'new', t: 'جديد' };
  return null;
}

/** تقييم المحل: معدل تقييمات بضاعته، كل تقييم بصوت */
export function stars(s: Shop): { r: number; n: number } | null {
  let r = 0;
  let n = 0;
  for (const x of s.items) {
    r += (x.r ?? 0) * (x.rn ?? 0);
    n += x.rn ?? 0;
  }
  return n ? { r: r / n, n } : null;
}
export const nRates = (n: number): string => cnt(n, 'تقييم واحد', 'تقييمين', 'تقييمات', 'تقييم');

/** يوصل خلال كم يوم، مثل ما تنحچي */
export const etaText = (s: Shop): string | null =>
  s.eta === undefined ? null : s.eta === 0 ? 'يوصل نفس اليوم' : s.eta === 7 ? 'يوصل خلال أسبوع' : `يوصل خلال ${cnt(s.eta, 'يوم', 'يومين', 'أيام', 'يوم')}`;
/** آخر يوم متوقع */
export const etaDay = (s: Shop, now: number): string | null => (s.eta === undefined ? null : s.eta === 0 ? 'اليوم' : day(now + s.eta * DAY));

export type Side = 'k' | 'r';
export const SIDES: Record<Side, string> = { k: 'الكرخ', r: 'الرصافة' };
const list = (t: string): string[] => t.split('،').map(norm);
const KARKH = list(
  'كرادة مريم،المنصور،اليرموك،الكاظمية،الدورة،السيدية،حي الجامعة،العامرية،الغزالية،البياع،الحارثية،القادسية،الحرية،الشعلة،أبو غريب،التاجي،14 رمضان،العدل،الإسكان،الوشاش،الجهاد،الفرات،العطيفية،الصالحية،العلاوي،علاوي الحلة،الرحمانية،الإعلام،الخضراء،العامل،أبو دشير،الشرطة،الداوودي،المأمون،حي الأطباء،الرضوانية،المحمودية،اليوسفية،سبع البور،الكرخ،حيفا،الشواكة،المثنى،الطوبجي',
);
const RUSAFA = list(
  'الكرادة،زيونة،الجادرية،الأعظمية،البنوك،الشعب،بغداد الجديدة،الزعفرانية،فلسطين،مدينة الصدر،الرشيد،الشيخ عمر،الباب الشرقي،السنك،البلديات،المشتل،الكمالية،الوزيرية،القاهرة،المستنصرية،أور،الحسينية،الراشدية،النعيرية،العبيدي،الغدير،الأمين،المغرب،الكسرة،باب المعظم،السعدون،البتاوين،جميلة،الصليخ،سبع أبكار،جسر ديالى،المدائن،المسبح،عرصات،الفضيلية،كمب سارة،الوحدة،الرياض،النضال،الرصافة،الشورجة،الكفاح،تونس،سومر،الحبيبية،الأورفلي،العلوية،أبو نؤاس',
);
/** أي صوب من دجلة. إذا المنطقة مو معروفة ما نخمّن */
export function side(area: string): Side | null {
  const a = norm(area);
  if (!a) return null;
  if (KARKH.some((k) => a.includes(k))) return 'k';
  return RUSAFA.some((k) => a.includes(k)) ? 'r' : null;
}
