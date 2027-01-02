// أشكال البيانات والقراءات المشتركة بين الصفحات
import { store, latin } from '@/lib/base';
import { DEPTS, SAMPLES, setDepts } from '@/lib/catalog';
import { cleanConfig, type Config, type SectorKey } from '@/lib/config';
import type { Choice, Customer, DeptKey, OrderLine, Status, Zone } from '@/lib/types';
import raw from '@/data/catalog.json';
import { db, must } from './db';

export interface ShopRow {
  id: string;
  name: string;
  area: string;
  phone: string;
  hours: string;
  color: string;
  fee: number;
  min: number;
  eta: number | null;
  zones: Zone[];
  live: boolean;
  demo: boolean;
  pos: number;
  created_at: string;
  products: { count: number }[];
}
export const shops = async (): Promise<ShopRow[]> =>
  must(await db().from('shops').select('id,name,area,phone,hours,color,fee,min,eta,zones,live,demo,pos,created_at,products(count)').is('products.par', null).order('pos').order('created_at', { ascending: false }).order('id')) as unknown as ShopRow[];

export interface Product {
  id: string;
  shop_id: string;
  name: string;
  dept: DeptKey;
  price: number;
  unit: string;
  img: string | null;
  photo: string | null;
  photos: string[];
  height: number | null;
  stock: number | null;
  about: string;
  live: boolean;
  sectors: SectorKey[] | null;
  src: string | null;
  sold: number;
  was: number | null;
  stars: number | null;
  stars_n: number;
  /** لون أو مقاس: تابع لمادة */
  par: string | null;
  opt: Choice | null;
  /** كم لون ومقاس إلها */
  kids: number;
}
export const PCOLS = 'id,shop_id,name,dept,price,unit,img,photo,photos,height,stock,about,live,sectors,src,sold,was,stars,stars_n,par,opt,kids';

export interface OrderRow {
  id: string;
  shop_id: string;
  status: Status;
  sector: SectorKey | null;
  driver: string | null;
  drv: { name: string; phone: string } | null;
  given_at: string | null;
  cash: number | null;
  settled_at: string | null;
  issue: string;
  memo: string;
  /** كم رجع للزبون من هذا الطلب */
  refund: number;
  hist: { s: Status; t: number }[];
  created_at: string;
  data: { shopName: string; items: OrderLine[]; fee: number; total: number; cust: Customer; why?: string; edited?: boolean; cp?: { code: string; off: number; by: 'mall' | 'shop' } };
  /** طلب تجربة: من جدوله الخاص، وبنفس شكل الطلب حتى تطلع نفس الشاشة */
  drill?: true;
}
export const DRILL = 'drill';
export async function drill(sid: string): Promise<OrderRow | null> {
  const d = must(await db().from('drills').select('shop_id,status,hist,data,created_at').eq('shop_id', sid).maybeSingle()) as Pick<OrderRow, 'shop_id' | 'status' | 'hist' | 'data' | 'created_at'> | null;
  return d && { ...d, id: DRILL, sector: null, driver: null, drv: null, given_at: null, cash: null, settled_at: null, issue: '', memo: '', refund: 0, drill: true };
}
export const OCOLS = 'id,shop_id,status,sector,driver,drv,given_at,cash,settled_at,issue,memo,refund,hist,created_at,data';
export const STATUS: Record<Status, string> = { new: 'جديد', ok: 'مقبول', prep: 'يتجهّز', ship: 'بالطريق', done: 'وصل', cancel: 'ملغي' };
/** شنو الخطوة الجاية، وشنو ينكتب على زرها */
export const NEXT: Partial<Record<Status, [Status, string]>> = { new: ['ok', 'اقبل الطلب'], ok: ['prep', 'ابدأ التجهيز'], prep: ['ship', 'طلع بالطريق'], ship: ['done', 'وصل للزبون'] };
export const SLOT: Record<Customer['slot'], string> = { '': 'أي وقت', am: 'الصبح', pm: 'العصر', ev: 'المسا' };
export const late = (o: OrderRow): boolean => !o.drill && o.status === 'new' && Date.now() - +new Date(o.created_at) > 36e5;
export const wa = (p: string): string => `https://wa.me/${p.replace(/\D/g, '').replace(/^0/, '964')}`;

/** قيمة بحث تدخل بفلتر PostgREST: الفواصل والأقواس تنشال حتى ما تغيّر معنى الفلتر */
export const term = (q: string): string =>
  latin(q)
    .replace(/[,()"'\\*%:]/g, ' ')
    .replace(/_/g, '\\_')
    .trim()
    .slice(0, 40);

const rtf = new Intl.RelativeTimeFormat('ar', { numeric: 'auto' });
export function ago(t: string | number): string {
  const m = Math.round((Date.now() - +new Date(t)) / 6e4);
  if (m < 1) return 'هسه';
  return m < 60 ? rtf.format(-m, 'minute') : m < 1440 ? rtf.format(-Math.round(m / 60), 'hour') : rtf.format(-Math.round(m / 1440), 'day');
}
const BAG = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad' });
/** اليوم ببغداد: 2026-01-31 */
export const bday = (t: number | Date = Date.now()): string => BAG.format(t);
/** بداية يوم بغداد */
export const dayStart = (d: string): string => `${d}T00:00:00+03:00`;

/** الأقسام الأصلية واللي انضافت. تتجدد من تنفتح اللوحة ومن يتغير الموقع */
export let DEPT = Object.entries(DEPTS) as [DeptKey, string][];
export function learn(c: Config): Config {
  setDepts(c.depts);
  DEPT = Object.entries(DEPTS) as [DeptKey, string][];
  return c;
}
export const siteAll = async (): Promise<Config> => learn(cleanConfig(Object.fromEntries((must(await db().from('site').select('key,val')) as { key: string; val: unknown }[]).map((r) => [r.key, r.val]))));
/** مكتبة صور المول: اسم كل صورة من أول مادة تستعملها */
export const LIB: { im: string; n: string; d: DeptKey }[] = (() => {
  const m = new Map<string, { im: string; n: string; d: DeptKey }>();
  for (const s of SAMPLES) for (const x of s.items) if (x.im && !m.has(x.im)) m.set(x.im, { im: x.im, n: x.n, d: x.d });
  for (const im of Object.keys(raw.wh)) if (!m.has(im)) m.set(im, { im, n: im.replaceAll('_', ' '), d: 'decor' });
  return [...m.values()];
})();
export const UNITS = ['قطعة', 'طقم', 'م²', 'متر', 'كيس', 'سطل', 'لوح', 'لفة', 'رول', 'لتر', 'كغم', 'كارتون'];
export const ETA = ['نفس اليوم', 'يوم واحد', 'يومين', '3 أيام', '4 أيام', '5 أيام', '6 أيام', 'أسبوع'];

/** ملف إكسل. الكاتب ينزل بس من ينضغط الزر */
export async function excel(file: string, n: string, rows: (string | number | null)[][]): Promise<void> {
  save(`${file}.xlsx`, (await import('./sheet')).book([{ n, rows }]));
}
export function save(file: string, b: Blob): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export const remember = <T extends string>(k: string, d: T): T => (typeof store.get(k) === 'string' ? (store.get(k) as T) : d);
