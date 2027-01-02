// إعدادات الموقع اللي تتحكم بيها اللوحة: أقسام الرئيسية، القطاعات، الصور، التواصل، واستقبال الطلبات.
// الموقع واللوحة يقرون من هنا، وكل قيمة تتنظف قبل ما تنعرض. الفارغ يرجع للأصلي
import { arr, obj, str } from './base';
import type { DeptKey, Extra, Item, SpaceKey } from './types';

export type SectorKey = 'home' | 'trade' | 'serve';
export interface Sector {
  k: SectorKey;
  n: string;
  t: string;
  /** أماكنه */
  l: SpaceKey[];
  /** الأقسام اللي تخصه أكثر من غيره */
  d: DeptKey[];
}
/** سكني، تجاري، خدمي: نوع المشروع اللي الزبون يجهّزه */
export const SECTORS: Sector[] = [
  {
    k: 'home',
    n: 'سكني',
    t: 'بيت أو شقة: صالة، مطبخ، حمام، غرف نوم، سطح، وحديقة',
    l: ['living', 'kitchen', 'bath', 'bed', 'kids', 'hall', 'roof', 'garden', 'facade'],
    d: ['decor', 'kitchen', 'textile', 'kids', 'art', 'appl', 'plants', 'out'],
  },
  { k: 'trade', n: 'تجاري', t: 'كافيه، مطعم، محل، أو مكتب: من الأرضية للكاونتر', l: ['cafe', 'rest', 'store', 'office'], d: ['cafe', 'shopfit', 'office', 'smart'] },
  { k: 'serve', n: 'خدمي', t: 'صالون، نادي، عيادة، روضة، أو فندق', l: ['salon', 'gym', 'clinic', 'nursery', 'hotel'], d: ['salon', 'gym'] },
];
export const isSector = (v: unknown): v is SectorKey => v === 'home' || v === 'trade' || v === 'serve';
/** مواد البناء والتأسيس تنفع أي مشروع */
const ALL: DeptKey[] = ['tiles', 'marble', 'paint', 'wood', 'plumb', 'bath', 'light', 'elec', 'cool', 'alum', 'gyps', 'insul', 'plaster', 'tools', 'power', 'clad'];
/** قطاعات الأقسام اللي انضافت من اللوحة (setDepts بالكتالوج يعبّيها) */
export const XSEC = new Map<string, SectorKey[]>();
export const autoSectors = (d: DeptKey): SectorKey[] => XSEC.get(d) ?? (ALL.includes(d) ? ['home', 'trade', 'serve'] : SECTORS.filter((s) => s.d.includes(d)).map((s) => s.k));

export type SectionKey = 'ads' | 'stores' | 'sectors' | 'quote' | 'show' | 'deals' | 'seen' | 'depts' | 'rooms' | 'film' | 'wall' | 'calc';
/** ترتيب الرئيسية الأصلي. free = عنوانه ينكتب من اللوحة */
export const SECTIONS: { k: SectionKey; n: string; free?: string }[] = [
  { k: 'ads', n: 'شاشة الإعلانات' },
  { k: 'stores', n: 'واجهات المحلات', free: 'المحلات' },
  { k: 'sectors', n: 'سكني، تجاري، خدمي', free: 'شنو تجهّز؟' },
  { k: 'quote', n: 'تسعيرة المشروع', free: 'اكتب مشروعك، والمحلات تسعّره' },
  { k: 'show', n: 'القطعة اللي تدور' },
  { k: 'deals', n: 'العروض', free: 'العروض' },
  { k: 'seen', n: 'شفتها قبل' },
  { k: 'depts', n: 'صور الأقسام' },
  { k: 'rooms', n: 'الغرف الجاهزة', free: 'غرف جاهزة' },
  { k: 'film', n: 'من هيكل لبيت' },
  { k: 'wall', n: 'حايط البضاعة', free: 'من بضاعة المحلات' },
  { k: 'calc', n: 'الحاسبة', free: 'الحاسبة' },
];

export interface Contact {
  phone: string;
  wa: string;
  mail: string;
  insta: string;
  fb: string;
  tiktok: string;
  addr: string;
  hours: string;
}
/** شروط يلتزم بيها صاحب المول. null = بعده ما ثبّتها، فما تنوعد */
export interface Rules {
  /** اسم الجهة القانوني ورقم إجازتها */
  name: string;
  lic: string;
  /** أيام الإرجاع: للعيب، ولتغيير الرأي (0 = ما يصير) */
  fault: number | null;
  back: number | null;
  /** خلال كم يوم ترجع الفلوس */
  days: number | null;
  /** أجرة التوصيل ترجع إذا الغلط من المحل */
  fee: boolean;
  /** منو يدفع رجعة المادة السليمة */
  pay: '' | 'buyer' | 'shop';
  /** صفحات نصها من محاميه */
  own: string[];
  /** شوكت ثبّتها آخر مرة */
  at: number;
}
export interface Config {
  home: { k: SectionKey; on: boolean; t: string }[];
  /** شريط فوگ الموقع */
  strip: { on: boolean; t: string; go: string };
  sectors: Record<SectorKey, { n: string; t: string }>;
  /** مكان الصورة ← مسارها بالمخزن */
  pics: Record<string, string>;
  contact: Contact;
  /** المول متوقف عن استلام الطلبات */
  stop: { on: boolean; t: string };
  /** محلات العرض المدموجة بالموقع مخفية، لأنها صارت بالقاعدة أو انحذفت */
  hide: boolean;
  rules: Rules;
  /** أقسام انضافت من اللوحة */
  depts: Extra[];
}

const PIC = /^(ads|pics|shops\/[\w-]{1,40})\/[\w-]{1,60}$/;
export const okPic = (v: unknown): v is string => typeof v === 'string' && PIC.test(v);
const tel = (v: unknown): string => (/^07\d{9}$/.test(String(v)) ? String(v) : '');
const nday = (v: unknown, lo: number): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= 60 ? v : null);
const user = (v: unknown): string => (typeof v === 'string' && /^[\w.]{2,40}$/.test(v) ? v : '');
/** وين يودّي الرابط: صفحات الموقع بس، وما يطلع لبرّا أبداً */
export function hrefOf(go: unknown): string | null {
  const [, t, id] = /^(item|shop|dept|space|sector)-([\w-]{1,40})$/.exec(String(go ?? '')) ?? [];
  if (t === 'item') return `/product/?id=${id}`;
  if (t === 'shop') return `/store/?id=${id}`;
  if (t === 'dept') return `/market/?d=${id}`;
  if (t === 'space') return `/market/?s=${id}`;
  if (t === 'sector' && isSector(id)) return `/sector/?k=${id}`;
  const page: Record<string, string> = {
    studio: 'studio.html',
    stores: '/stores/',
    market: '/market/',
    deals: '/market/?off=1',
    atelier: '/atelier/',
    calculator: '/calculator/',
    support: '/support/',
    quote: '/quote/?new=1',
  };
  return page[String(go)] ?? null;
}

export function cleanConfig(site: unknown): Config {
  const r = obj(site);
  const h = obj(r.home);
  const saved = arr(h.list)
    .map(obj)
    .filter((x) => SECTIONS.some((s) => s.k === x.k))
    .map((x) => ({ k: x.k as SectionKey, on: x.on !== false, t: str(x.t, 40).trim() }))
    .filter((x, i, l) => l.findIndex((y) => y.k === x.k) === i);
  /* قسم جديد نزل بالموقع بعد ما انحفظ الترتيب: ياخذ مكانه الأصلي */
  for (const [i, s] of SECTIONS.entries()) if (!saved.some((x) => x.k === s.k)) saved.splice(Math.min(i, saved.length), 0, { k: s.k, on: true, t: '' });
  const sec = obj(r.sectors);
  const c = obj(r.contact);
  const st = obj(r.settings);
  const strip = obj(h.strip);
  const ru = obj(r.rules);
  const depts = arr(obj(r.depts).list)
    .map(obj)
    .filter((d) => /^x[a-z0-9]{3,11}$/.test(String(d.k)) && str(d.n, 24).trim())
    .slice(0, 40)
    .map((d): Extra => ({ k: String(d.k), n: str(d.n, 24).trim(), g: str(d.g, 10), t: str(d.t, 90).trim(), ph: okPic(d.ph) ? d.ph : null, s: arr(d.s).filter(isSector) }));
  return {
    depts,
    home: saved,
    strip: { on: strip.on === true && !!str(strip.t, 90).trim(), t: str(strip.t, 90).trim(), go: str(strip.go, 60) },
    sectors: Object.fromEntries(SECTORS.map((s) => [s.k, { n: str(obj(sec[s.k]).n, 20).trim() || s.n, t: str(obj(sec[s.k]).t, 120).trim() || s.t }])) as Config['sectors'],
    pics: Object.fromEntries(Object.entries(obj(r.pics)).filter((e): e is [string, string] => /^[a-z]{2,8}\.[\w-]{1,40}$/.test(e[0]) && okPic(e[1]))),
    contact: {
      phone: tel(c.phone),
      wa: tel(c.wa),
      mail: /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(String(c.mail ?? '')) ? str(c.mail, 80) : '',
      insta: user(c.insta),
      fb: user(c.fb),
      tiktok: user(c.tiktok),
      addr: str(c.addr, 120).trim(),
      hours: str(c.hours, 60).trim(),
    },
    stop: { on: st.stop === true, t: str(st.why, 160).trim() },
    hide: st.hide === true,
    rules: {
      name: str(ru.name, 80).trim(),
      lic: str(ru.lic, 40).trim(),
      fault: nday(ru.fault, 1),
      back: nday(ru.back, 0),
      days: nday(ru.days, 1),
      fee: ru.fee === true,
      pay: ru.pay === 'buyer' || ru.pay === 'shop' ? ru.pay : '',
      own: arr(ru.own).map((x) => str(x, 10)),
      at: Number(ru.at) || 0,
    },
  };
}
/** قطاعات المادة: اللي حددته اللوحة، وإذا ماكو فحسب مكانها وقسمها */
export function sectorsOf(x: Item, inSpace: (x: Item, k: SpaceKey) => boolean): SectorKey[] {
  if (x.sc?.length) return x.sc;
  const auto = autoSectors(x.d);
  const by = SECTORS.filter((s) => s.l.some((k) => inSpace(x, k))).map((s) => s.k);
  return [...new Set([...auto, ...by])];
}
