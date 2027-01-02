// يفهم جدول البضاعة: وين الاسم والسعر، بشنو مكتوب السعر، وكل مادة من يا قسم
import words from '@/data/words.json';
import { latin } from '@/lib/base';
import { norm } from '@/lib/find';
import type { DeptKey } from '@/lib/types';
import { DEPT, LIB, type Product } from './data';

export type Key = 'n' | 'p' | 'u' | 'st' | 'd' | 'ab' | 'h' | 'im' | 'id';
export const KEYS: [Key, string][] = [
  ['n', 'اسم المادة'],
  ['p', 'السعر'],
  ['u', 'الوحدة'],
  ['st', 'المخزون'],
  ['d', 'القسم'],
  ['ab', 'الوصف'],
  ['h', 'الارتفاع'],
  ['im', 'اسم ملف الصورة'],
];
export const CODE = 'كود المول';
export type Cols = Partial<Record<Key, number>>;

/* ---------- الأعمدة ---------- */
const HEAD: [Key, RegExp, RegExp | null, number][] = [
  ['id', /^كود المول/, null, 9],
  ['p', /سعر (ال)?(بيع|مفرد|مستهلك|زبون)|(selling|retail|unit) price/, null, 5],
  ['p', /^(ال)?سعر|price|^مبلغ البيع|^(ال)?مفرد$/, /شراء|كلف|تكلف|جمله|cost|قديم|اجمالي|مجموع|total|buy/, 4],
  ['im', /صوره|صور|image|photo|picture/, null, 4],
  ['n', /اسم (ال)?(ماده|منتج|صنف|بضاعه|سلعه)|(item|product|material) ?name/, null, 6],
  ['n', /^(ال)?(اسم|ماده|منتج|صنف|بيان|سلعه|بضاعه|مواد|اصناف)$|^(item|product|name|description|desc)$/, null, 3],
  ['u', /وحده|^unit$|uom/, /سعر/, 4],
  ['st', /كميه|مخزون|رصيد|^(ال)?(عدد|باقي|متوفر|موجود)|qty|quantity|stock|balance/, /مباع|sold/, 4],
  ['d', /قسم|^(ال)?(فيه|مجموعه|تصنيف|نوع|صنف رييسي)|categor|group|^type$/, null, 4],
  ['ab', /وصف|تفاصيل|مواصفات|description|details|spec/, null, 2],
  ['h', /ارتفاع|height/, null, 4],
];
/* النص ينظف قبل ما ينقارن، فالقاعدة هم لازم تنكتب بنفس الشكل */
const same = <T extends unknown[]>(l: T[]): T[] => l.map((x) => x.map((v) => (v instanceof RegExp ? new RegExp(norm(v.source), v.flags) : v)) as T);
const COL = same(HEAD);
/** اسم كل عمود من سطر العناوين */
function byHead(r: string[]): Cols {
  const hit: [Key, number, number][] = [];
  r.forEach((c, x) => {
    const t = norm(c).replace(/[():/\\.*_-]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t || t.length > 34) return;
    for (const [k, on, off, w] of COL) if (on.test(t) && !off?.test(t)) hit.push([k, x, w]);
  });
  const m: Cols = {};
  const used = new Set<number>();
  for (const [k, x] of hit.sort((a, b) => b[2] - a[2] || a[1] - b[1]))
    if (m[k] === undefined && !used.has(x)) {
      m[k] = x;
      used.add(x);
    }
  return m;
}
/** سطر العناوين والأعمدة. at = أول سطر بضاعة */
export function layout(rows: string[][]): { at: number; cols: Cols } {
  let best: { at: number; cols: Cols; s: number } | null = null;
  for (let y = 0; y < Math.min(rows.length, 20); y++) {
    const m = byHead(rows[y]!);
    const s = Object.keys(m).length;
    if (s >= 2 && (m.n !== undefined || m.p !== undefined) && s > (best?.s ?? 1)) best = { at: y + 1, cols: m, s };
  }
  const at = best?.at ?? 0;
  const cols: Cols = best?.cols ?? {};
  if (cols.n === undefined && cols.ab !== undefined) {
    cols.n = cols.ab;
    delete cols.ab;
  }
  /* بلا عناوين: الاسم أطول نص، والسعر العمود اللي أرقامه أكبر */
  const body = rows.slice(at, at + 200);
  const w = Math.max(0, ...body.map((r) => r.length));
  const used = new Set(Object.values(cols));
  const stat = Array.from({ length: w }, (_, x) => {
    const v = body.map((r) => r[x] ?? '').filter(Boolean);
    const num = v.map(money).filter((m) => m !== null);
    const nums = num.length / Math.max(1, v.length);
    const txt = v.filter((c) => /\p{L}{2}/u.test(c));
    return { x, fill: v.length / Math.max(1, body.length), nums, mid: median(num.map((m) => m.v)), len: txt.reduce((s, c) => s + c.length, 0) / Math.max(1, v.length), uniq: new Set(v).size / Math.max(1, v.length) };
  }).filter((s) => !used.has(s.x) && s.fill > 0.3);
  if (cols.n === undefined) {
    const s = stat.filter((c) => c.len > 2).sort((a, b) => b.len * b.uniq - a.len * a.uniq)[0];
    if (s) cols.n = s.x;
  }
  if (cols.p === undefined && !best) {
    const s = stat.filter((c) => c.x !== cols.n && c.nums > 0.7).sort((a, b) => b.mid - a.mid)[0];
    if (s) cols.p = s.x;
  }
  return { at, cols };
}
const median = (l: number[]): number => (l.length ? [...l].sort((a, b) => a - b)[l.length >> 1]! : 0);

/* ---------- السعر ---------- */
/** «12,500 د.ع» و«١٢ ألف» و«$45». رقمين بنفس الخانة = ما نعرف يا واحد */
export function money(s: string): { v: number; usd: boolean; k: boolean } | null {
  const t = latin(s)
    .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
    .replace(/(\d)[,٬،'](?=\d{3}(\D|$))/g, '$1')
    .replace(/(\d)[,٬،'](?=\d{3}(\D|$))/g, '$1');
  const n = t.match(/\d+(?:\.\d+)*/g);
  if (n?.length !== 1) return null;
  /* النقطة فاصلة آلاف إذا بعدها ثلاث أرقام آخرها صفر: إكسل نفسه ما يكتب 12.500 لرقم */
  const v = Number(/^\d{1,3}(\.\d{3})*\.\d{2}0$/.test(n[0]) ? n[0].replaceAll('.', '') : n[0]);
  if (!Number.isFinite(v) || v < 0 || /-\s*\d/.test(t)) return null;
  return { v, usd: /\$|دولار|usd/i.test(t), k: /(^|[\s\d])(الف|ألف|الاف|آلاف)(\s|$)/.test(t) };
}
export type Unit = 'iqd' | 'k' | 'usd';
/** بشنو مكتوبة الأسعار. null = الأرقام صغيرة وما ينعرف، لازم صاحب المحل يگول */
export function currency(l: string[]): Unit | null {
  const m = l.map(money).filter((x) => x !== null);
  if (!m.length) return 'iqd';
  if (m.filter((x) => x.usd).length > m.length / 2) return 'usd';
  const plain = m.filter((x) => !x.usd && !x.k).map((x) => x.v);
  return plain.length && median(plain) < 500 ? null : 'iqd';
}
const r250 = (v: number): number => Math.max(250, Math.round(v / 250) * 250);
export function dinar(s: string, unit: Unit, hundred: number | null): number | null {
  const m = money(s);
  if (!m || !m.v) return null;
  if (m.k) return Math.round(m.v * 1000);
  if (m.usd || unit === 'usd') return hundred ? r250((m.v * hundred) / 100) : null;
  return Math.round(unit === 'k' ? m.v * 1000 : m.v);
}

/* ---------- الوحدة ---------- */
const UNIT: [RegExp, string][] = [
  [/^(م2|م\^2|م²|متر ?مربع|m2|m²|sqm)$/, 'م²'],
  [/^(م|متر|متر طول|م ط|م\.ط|m|meter)$/, 'متر'],
  [/^(قطعه|حبه|عدد|واحد|pcs?|pieces?|each|ea|unit)$/, 'قطعة'],
  [/^(كيس|bag)$/, 'كيس'],
  [/^(سطل|bucket)$/, 'سطل'],
  [/^(لوح|sheet)$/, 'لوح'],
  [/^(رول|roll)$/, 'رول'],
  [/^(لفه|coil)$/, 'لفة'],
  [/^(طقم|سيت|سيت كامل|set)$/, 'طقم'],
  [/^(لتر|l|liter|litre)$/, 'لتر'],
  [/^(كغم|كغ|كيلو|kg)$/, 'كغم'],
  [/^(كارتون|كارتونه|كرتون|كرتونه|box|carton|ctn)$/, 'كارتون'],
];
const UNITS_ = same(UNIT);
export function unit(s: string): string {
  const t = norm(s).trim();
  return UNITS_.find(([r]) => r.test(t))?.[1] ?? s.trim().slice(0, 14);
}

/* ---------- القسم ---------- */
/* الأقسام تنضاف من اللوحة، فنعيد القائمة إذا تبدلت */
let seen: typeof DEPT | null = null;
let NAMES: (readonly [DeptKey, string])[] = [];
const names = (): typeof NAMES => {
  if (seen !== DEPT) {
    seen = DEPT;
    NAMES = DEPT.map(([k, n]) => [k, norm(n)] as const);
  }
  return NAMES;
};
/* أول كلمة بالاسم هي المادة، والباقي وصفها: «لاصق كاشي» لاصق، و«كرسي حديقة» كرسي */
const WORD: [RegExp, DeptKey][] = [
  [/كاشي|بورسلين|بورسلان|سيراميك|بلاط|موزاي|انترلوك|جفقيم|قاشاني|زليج|تيرازو|ترويبه|جروت|لاصق كاشي|tile|porcelain|ceramic/, 'tiles'],
  [/مرمر|رخام|جرانيت|كرانيت|حجر|حلان|marble|granite/, 'marble'],
  [/صبغ|اصباغ|دهان|سيلر|معجون|بويه|طلاء|وارنيش|تنر|اساس ماي|بخاخ صبغ|paint|putty|primer/, 'paint'],
  [/^(ال)?(باب|ابواب)|باركيه|خشب زان|mdf|hdf|معاكس|بلايوود|وزره|^درج|door|parquet|plywood/, 'wood'],
  [/مطبخ|مطابخ|kitchen/, 'kitchen'],
  [/بوري|بواري|انبوب|صرف|خلاط|حنفي|محبس|سيفون|تانكي|خزان ماء|مضخه|ماطور|^كوع|^نبل|ppr|بي بي ار|صحيات|تاسيسات صحيه|pipe|faucet|mixer|valve|water pump|water tank/, 'plumb'],
  [/مغسله|مغاسل|شاور|مرحاض|تواليت|بانيو|دوش|شطاف|كابينه|طقم حمام|سيت حمام|basin|toilet|shower|bathtub/, 'bath'],
  [/سبوت|لمبه|لمبات|ثريا|اناره|اضاءه|ليد|\bled\b|نيون|بلجكتور|كشاف|اباجوره|فانوس|ضوه|spot ?light|spot|light|lamp|bulb|chandelier/, 'light'],
  [/سلك|اسلاك|واير|كيبل|سويج|بلك|جوزه|كهرباييات|كهرباء|محوله|بلاك|قاطع \d|سركت|لوحه توزيع|cable|wire|switch|socket|breaker/, 'elec'],
  [/سبالت|سبلت|مكيف|كيزر|سخان|مبرده|مدفاه|صوبه|دفايه|مروحه|تبريد|تكييف|air condition|split unit|heater|boiler|\bfan\b/, 'cool'],
  [/قنف|كرسي|كراسي|ميز|طاوله|سرير|كنتور|بوفيه|تخم|دولاب|كومدي|فوتيه|بوف|جرارات|غرفه نوم|طقم نوم|اثاث|خزانه|chair|table|sofa|\bbed\b|wardrobe/, 'decor'],
  [/ستار|ستاير|برده|بردات|زوليه|زوالي|سجاد|موكيت|ورق جدران|شرشف|لحاف|بطانيه|مفروشات|curtain|carpet|\brug\b/, 'textile'],
  [/اسبريسو|قهوه|كافيه|مطعم|ثلاجه عرض/, 'cafe'],
  [/كاشير|ستاند|فاترينه|مانيكان|لوحه محل/, 'shopfit'],
  [/(كرسي|كراسي|ميز|طاوله) (مكتب|مدير|اجتماعات)|مكتب|مكاتب|اجتماعات|فايلات/, 'office'],
  [/كرسي (حلاقه|صالون|مساج)|حلاقه|صالون|مساج/, 'salon'],
  [/حديقه|حدايق|مرجوحه|مظله|شوي|منقله|شوايه|نافوره|برگوله|بركوله|تشميس|خارجي/, 'out'],
  [/نبته|نبات|شتله|سندانه|ثيل|سماد|شجره|نخله|صبار|زرع/, 'plants'],
  [/المنيوم|زجاج|جام|شباك|شبابيك|سيكوريت|المنيوم|aluminum|aluminium|glass|window/, 'alum'],
  [/جبس|جبسم|سقف ثانوي|بورك|كورنيش|سقوف|gypsum/, 'gyps'],
  [/عزل|عازل|بيتومين|لباد|صوف صخري|insulation|membrane/, 'insul'],
  [/اسمنت|سمنت|رمل|حصو|طابوق|بلوك|لبخ|حديد تسليح|شيش|جص|نوره|بناء|انشاييه|cement|sand\b|rebar|brick/, 'plaster'],
  [/كاميرا|كامره|كاميرات|قفل ذكي|بصمه|انذار|انتركم|dvr|nvr|مراقبه|camera|smart lock|cctv/, 'smart'],
  [/دريل|كوسره|مفك|مطرقه|عده|عدد يدويه|جاكوج|منشار|سلم|رول[هة]|فرشاه|شريط قياس|درنفيس|سبانه|كفوف|براغي|برغي|مسمار|مسامير|قفل|drill|saw\b|hammer|ladder|screw/, 'tools'],
  [/شمسي|انفرتر|بطاري|مولده|ليثيوم|طاقه|solar|inverter|battery|generator/, 'power'],
  [/ثلاجه|غساله|طباخ|فرن|مايكرويف|براد|شفاط|مجمده|مكنسه|نشافه|اجهزه|fridge|refrigerator|washer|oven|cooker/, 'appl'],
  [/(سرير|غرفه|غرف|ميز|زوليه|خزانه|كنتور|مكتبه) (ال)?(اطفال|بيبي|طفل)|اطفال|بيبي|للطفل/, 'kids'],
  [/لوحه|تمثال|مزهري|ساعه|شمعدان|مرايا|مرايه|تحف|فازه|اكسسوار|مخد|ديكور|برفان/, 'art'],
  [/تكسيه|بديل (ال)?(خشب|مرمر|رخام)|شرايح خشب|الواح جداري|مايكروسمنت|بانوه/, 'clad'],
  [/رياض|دمبلص|تريدمل|بايسكل|جهاز ركض|اثقال|تمارين/, 'gym'],
];
/* كلام المول عن مواده: كل كلمة شكد تنتمي لكل قسم */
const LEARN = (() => {
  const m = new Map<string, Map<DeptKey, number>>();
  const kw = words as Record<string, string>;
  for (const x of LIB)
    for (const [t, w] of [...tokens(x.n).map((t) => [t, 1] as const), ...tokens(kw[x.im] ?? '').map((t) => [t, 0.3] as const)]) {
      const d = m.get(t) ?? new Map<DeptKey, number>();
      d.set(x.d, (d.get(x.d) ?? 0) + w);
      m.set(t, d);
    }
  return m;
})();
function tokens(s: string): string[] {
  return norm(s)
    .split(/[^\p{L}]+/u)
    .map((t) => (t.length > 4 ? t.replace(/^(ال|لل)/, '') : t))
    .filter((t) => t.length > 2);
}
const WORDS = same(WORD);
/** مكتوب اسم القسم نفسه: «الأصباغ» و«صحيات» */
const named = (g: string): DeptKey | null => (names().find(([, n]) => n === g) ?? names().find(([, n]) => g.length > 3 && (n.includes(g) || g.includes(n))))?.[0] ?? null;
export function dept(name: string, group = ''): DeptKey | null {
  const g = norm(group).trim();
  const own = g && named(g);
  if (own) return own;
  const s = new Map<DeptKey, number>();
  const up = (d: DeptKey, w: number): void => void s.set(d, (s.get(d) ?? 0) + w);
  const t = norm(name).trim();
  for (const [r, d] of WORDS) {
    if (g && r.test(g)) up(d, 5);
    const m = r.exec(t);
    if (m) up(d, (m.index === 0 ? 6 : m.index < 12 ? 2.6 : 2) + m[0].length * 0.08);
  }
  for (const x of tokens(name)) {
    const m = LEARN.get(x);
    if (!m) continue;
    const sum = [...m.values()].reduce((a, b) => a + b, 0);
    for (const [d, w] of m) up(d, (1.6 * w) / (sum + 0.6));
  }
  const [a, b] = [...s].sort((x, y) => y[1] - x[1]);
  return a && a[1] >= 1.9 && a[1] - (b?.[1] ?? 0) > 0.05 ? a[0] : null;
}

/* ---------- السطور ---------- */
export type State = 'new' | 'edit' | 'same' | 'price' | 'dept' | 'twin' | 'dup' | 'name' | 'kids';
export interface Line {
  k: number;
  n: string;
  p: number | null;
  raw: string;
  u: string;
  st: number | null;
  d: DeptKey | null;
  ab: string;
  h: number | null;
  im: string;
  hit: Product | null;
  s: State;
}
/** المكتوب بالملف نفسه. الخانة اللي ما الها عمود ما تنلمس بالمادة الموجودة */
export function lines(rows: string[][], at: number, c: Cols, o: { unit: Unit; hundred: number | null; wait?: boolean; old: Product[]; edit: Map<number, { p?: number | null; d?: DeptKey }> }): Line[] {
  const get = (r: string[], k: Key): string => (c[k] === undefined ? '' : (r[c[k]] ?? ''));
  const byId = new Map(o.old.map((p) => [p.id, p]));
  const byName = new Map<string, Product[]>();
  for (const p of o.old) byName.set(norm(p.name).trim(), [...(byName.get(norm(p.name).trim()) ?? []), p]);
  const seen = new Set<string>();
  const out: Line[] = [];
  let title: string = '';
  /* عمود واحد: السعر بآخر السطر */
  const one = c.p === undefined;
  for (let y = at; y < rows.length; y++) {
    const r = rows[y]!;
    let n = get(r, 'n').slice(0, 200);
    let raw = get(r, 'p');
    if (one && n) {
      const m = n.match(/^(.*?\p{L}.*?)[\s:=\-–—.]+((?:\$\s*)?[\d٠-٩][\d٠-٩.,٬]*\s*(?:الف|ألف|دينار|د\.ع\.?|دولار|\$)?(?:\s*(?:دينار|د\.ع\.?))?)\s*$/u);
      if (m) [n, raw] = [m[1]!.trim(), m[2]!];
    }
    n = n.replace(/^[\s\-–•*.]+/, '').trim();
    if (!n && !raw) continue;
    if (/^(ال)?(مجموع|اجمالي|total)/.test(norm(n))) continue;
    /* سطر بيه بس عنوان قسم، مثل «الأصباغ» */
    if (!raw && !one && r.filter(Boolean).length === 1 && n.length < 30 && named(norm(n).trim()) && get(rows[y + 1] ?? [], 'p')) {
      title = n;
      continue;
    }
    const e = o.edit.get(y);
    const nm = n.slice(0, 70).trim();
    const key = norm(nm).trim();
    const same = byName.get(key) ?? [];
    const hit = byId.get(get(r, 'id')) ?? (same.length === 1 ? same[0]! : null);
    const p = e?.p !== undefined ? e.p : dinar(raw, o.unit, o.hundred);
    const g = get(r, 'd') || title;
    const d = e?.d ?? (c.d === undefined && hit ? hit.dept : dept(nm, g)) ?? hit?.dept ?? null;
    const st = money(get(r, 'st'));
    const h = money(get(r, 'h'));
    const u = get(r, 'u');
    const l: Line = { k: y, n: nm, p, raw, u: u ? unit(u) : hit ? hit.unit : d && ['tiles', 'marble', 'clad'].includes(d) ? 'م²' : 'قطعة', st: st ? Math.round(st.v * 1000) / 1000 : c.st !== undefined && hit ? hit.stock : null, d, ab: get(r, 'ab').slice(0, 600), h: h && h.v >= 1 && h.v <= 600 ? Math.round(h.v) : null, im: get(r, 'im'), hit, s: 'new' };
    const id = hit?.id ?? key;
    l.s = nm.length < 2 ? 'name' : seen.has(id) ? 'dup' : hit?.kids ? 'kids' : same.length > 1 && !hit ? 'twin' : !p && !(o.wait && money(raw)?.v) ? 'price' : !d ? 'dept' : !hit ? 'new' : Object.keys(diff(l, c)).length ? 'edit' : 'same';
    seen.add(id);
    out.push(l);
  }
  return out;
}
/** اللي يتغير بالمادة الموجودة */
export function diff(l: Line, c: Cols): Record<string, unknown> {
  const x = l.hit!;
  const o: Record<string, unknown> = {};
  if (l.n !== x.name && norm(l.n).trim() !== norm(x.name).trim()) o.n = l.n;
  if (l.p && l.p !== x.price) o.p = l.p;
  if (l.d && l.d !== x.dept) o.d = l.d;
  if (c.u !== undefined && l.u !== x.unit) o.u = l.u;
  if (c.st !== undefined && l.st !== null && l.st !== x.stock) o.st = l.st;
  if (c.h !== undefined && l.h !== null && l.h !== x.height) o.h = l.h;
  if (c.ab !== undefined && l.ab && l.ab !== x.about) o.ab = l.ab;
  return o;
}
/** صورة باسم المادة أو باسم الملف المكتوب بالجدول */
const stem = (s: string): string =>
  norm(s.split(/[\\/]/).pop() ?? '')
    .replace(/\.(jpe?g|png|webp|heic|gif|bmp)$/i, '')
    .replace(/\(\d+\)$|[ _-]copy$/, '')
    .replace(/[\s_-]+/g, ' ')
    .trim();
export function match(l: Line[], files: File[]): Map<number, File> {
  const f = new Map(files.map((x) => [stem(x.name), x]));
  const m = new Map<number, File>();
  for (const x of l) {
    const hit = (x.im && f.get(stem(x.im))) || f.get(stem(x.n));
    if (hit) m.set(x.k, hit);
  }
  return m;
}
