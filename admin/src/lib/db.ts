// الربط ويا القاعدة. المفتاح عام: كل صلاحية يقررها الخادم بدور صاحب الجلسة، واللوحة بس تخفي اللي ما يخصه
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { API, KEY, MEDIA } from '@/lib/api';
import { report } from '@/lib/oops';

let c: SupabaseClient | null = null;
/** جلسة اللوحة مفصولة عن جلسة الزبون بالموقع */
export const db = (): SupabaseClient => (c ??= createClient(API, KEY, { auth: { storageKey: 'ziru-panel', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }));

const SAY: Record<string, string> = {
  denied: 'ما عندك صلاحية لهذا الشي، أو تغيّر من ثاني. حدّث الصفحة.',
  gone: 'المادة انحذفت من مكان ثاني',
  shop: 'المحل ما موجود',
  taken: 'هذا المحل موجود قبل',
  name: 'اكتب الاسم، حرفين على الأقل',
  phone: 'الموبايل لازم 11 رقم ويبدي بـ07',
  body: 'الرسالة قصيرة',
  many: 'محاولات هواي بوقت قصير. انتظر شوية وجرّب',
  full: 'المحل وصل للحد: 2000 مادة',
  goods: 'ماكو مادة طالعة بالموقع لهذا المحل. نزّل مادة أول',
  acct: 'هذا المحل بلا حساب. سويله حساب أول',
  late: 'هذا خلص قبل شوية، ما يتغيّر',
  more: 'الكمية تنقص بس، ما تزيد على الزبون',
  empty: 'ما يبقى شي بالطلب. ألغيه بدل ما تفرغه',
  driver: 'السائق موقوف أو انحذف',
  changed: 'المبلغ تغيّر من فتحت الصفحة. شوف الرقم الجديد أول',
  cash: 'اكتب المبلغ اللي استلمته',
  why: 'اكتب السبب',
  used: 'هذا الإيميل عنده حساب قبل',
  exists: 'هذا الإيميل عنده حساب قبل',
  email: 'الإيميل مو صحيح',
  perms: 'اختار صلاحية وحدة على الأقل',
  password: 'كلمة السر 8 أحرف على الأقل، وما تكون سهلة',
  code: 'هذا الرابط انستعمل قبل أو خلص وقته',
  who: 'هذا مو إيميل صاحب السوق',
  busy: 'عنده توصيلة مفتوحة. اسحبها منه أول',
  open: 'عنده طلب أو مرتجع مفتوح، أو حسابه ويا المول بعده ما متصفي. خلّصها أول',
  cut: 'النسبة من 0 إلى 50',
  pay_sum: 'المبلغ لازم يكون أكثر من صفر وما يتجاوز الحساب',
  ret_late: 'الإرجاع يصير على طلب وصل للزبون بس',
  ret_open: 'على هذا الطلب مرتجع مفتوح. خلّصه أول',
  ret_more: 'الكمية أكثر من اللي باقي عند الزبون',
  ret_sum: 'المبلغ أكثر من قيمة المادة وتوصيلها',
  items: 'اختار المادة اللي ترجع',
  cp_code: 'الكود 3 إلى 16 حرف إنكليزي أو رقم',
  cp_taken: 'هذا الكود موجود. اختار غيره',
  cp_live: 'هذا الكوبون انستعمل، فما ينحذف. وقّفه من مفتاحه',
  tag: 'اكتب اسم اللون أو المقاس',
  twin: 'نفس اللون والمقاس مكرر',
  nop: 'كل لون ومقاس يحتاج سعر',
  pick: 'هاي المادة إلها ألوان ومقاسات. اختار واحد منها',
  zones: 'اسم المنطقة من حرفين إلى 40 حرف، والأجرة لحد 10 مليون',
  zone: 'المحل ما يوصل لهالمنطقة',
  fee: 'أجرة التوصيل تغيّرت. حدّث الصفحة',
  text: 'اكتب العنوان والكلام، 3 أحرف على الأقل',
  soon: 'انرسل إشعار قبل شوية. الزبون ما يوصله أكثر من واحد كل 20 ساعة',
  nobody: 'ماكو زبون بهذا الاختيار فعّل إشعار العروض',
  nopush: 'هذا الحساب ما عنده جهاز مفعّل. افتح «الإشعارات» وفعّلها على موبايلك أول',
  step: 'هاي الجلسة ناقصتها الخطوة الثانية. اكتب الكود',
  out: 'هذا الجهاز انطلع من الحساب. ادخل من جديد',
  enroll: 'لازم تشغّل الدخول بخطوتين أول',
  spare: 'هذا الرمز مو صحيح أو انستعمل قبل',
  nomfa: 'هذا الحساب ما مشغّل الدخول بخطوتين أصلاً',
  mfa_first: 'شغّل الدخول بخطوتين على حسابك أول، وبعدين ألزم الفريق',
  bad: 'قيمة ما تصير. راجع اللي كتبته',
};
export class Oops extends Error {}
/** أي خطأ من القاعدة أو الدوال يطلع بجملة وحدة مفهومة */
export function say(e: unknown): string {
  if (e instanceof Oops) return e.message;
  const m = e && typeof e === 'object' && 'message' in e ? String(e.message) : String(e);
  const code = e && typeof e === 'object' && 'code' in e ? String(e.code) : '';
  if (Object.hasOwn(SAY, m)) return SAY[m]!;
  if (/fetch|network|load failed/i.test(m)) return 'النت مقطوع. ما انحفظ شي، جرّب مرة ثانية';
  if (code === '23514' || code === '22P02' || code === '22003') return SAY.bad!;
  if (code === '42501' || code === 'PGRST301') return SAY.denied!;
  console.warn(e);
  /* خطأ ما إله اسم: ينكتب بصفحة المراقبة */
  report(e, 'say');
  return 'صار خلل بالخادم. جرّب مرة ثانية';
}
const must = <T>(r: { data: T | null; error: unknown }): T => {
  if (r.error) throw r.error;
  return r.data as T;
};
export const rpc = async <T = unknown>(f: string, a: Record<string, unknown> = {}): Promise<T> => must((await db().rpc(f, a)) as { data: T | null; error: unknown });

/** دوال الحسابات على الخادم */
export async function accounts<T = Record<string, unknown>>(b: Record<string, unknown>): Promise<T> {
  const r = (await db().functions.invoke('accounts', { body: b })) as { data: (T & { error?: string }) | null; error: unknown };
  if (r.error || !r.data) throw r.error ?? new Error('server');
  if (r.data.error) throw new Error(r.data.error);
  return r.data;
}
export { must };

/* ---------- الصور ---------- */
export const media = (p: string): string => MEDIA + p;
const name = (): string => crypto.randomUUID();
/** أي صورة تنزل بحجم مناسب قبل ما ترتفع: الموبايل يصوّر 12 ميگا والموقع يحتاج عُشرها */
export async function shrink(f: Blob, max: number, q = 0.84): Promise<Blob> {
  const b = await createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => {
    throw new Oops('الصورة ما تنقرا. جرّب JPG أو PNG');
  });
  const k = Math.min(1, max / Math.max(b.width, b.height));
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(b.width * k));
  cv.height = Math.max(1, Math.round(b.height * k));
  const g = cv.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(b, 0, 0, cv.width, cv.height);
  b.close();
  for (const type of ['image/webp', 'image/jpeg']) {
    const o = await new Promise<Blob | null>((y) => cv.toBlob(y, type, q));
    if (o?.type === type) return o;
  }
  throw new Oops('الصورة ما انحفظت. جرّب صورة ثانية');
}
/** ترجع المسار اللي ينكتب بالقاعدة */
export async function upload(dir: string, f: Blob): Promise<string> {
  const p = `${dir}/${name()}`;
  must(await db().storage.from('media').upload(p, f, { contentType: f.type, cacheControl: '31536000' }));
  return p;
}
export const wipe = async (l: string[]): Promise<void> => {
  if (l.length) await db().storage.from('media').remove(l);
};
/** صور المنتجات: تنمسح بس إذا ما بقى منتج يستعملها */
export async function wipeFree(l: (string | null | undefined)[]): Promise<void> {
  const p = l.filter((x): x is string => !!x);
  if (p.length) await wipe(await rpc<string[]>('free_media', { paths: p })).catch((e: unknown) => console.warn(e));
}
