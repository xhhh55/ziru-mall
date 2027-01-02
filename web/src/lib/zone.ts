// أجرة التوصيل حسب المنطقة. نفس حساب القاعدة بالضبط (private.fee_to)، والقاعدة ترفض الطلب إذا اختلفوا
import { norm } from './find';
import { side } from './trust';
import type { Place, Shop, Zone } from './types';

export const GOVS = ['بغداد', 'البصرة', 'نينوى', 'أربيل', 'السليمانية', 'دهوك', 'كركوك', 'الأنبار', 'ديالى', 'صلاح الدين', 'بابل', 'كربلاء', 'النجف', 'واسط', 'الديوانية', 'المثنى', 'ذي قار', 'ميسان', 'حلبجة'];
export const HOME = GOVS[0]!;
const flat = (t: string): string => norm(t).replace(/\s+/g, ' ').trim();

/** أجرة هذا المحل لهذا المكان. null = ما يوصل لهناك */
export function feeTo(s: Pick<Shop, 'fee' | 'zones'>, p: Place): number | null {
  if (!s.zones?.length) return s.fee;
  const home = flat(p.gov || HOME) === flat(HOME);
  const a = flat(p.area);
  const sd = side(p.area);
  let best = 0;
  let fee: number | null = s.fee;
  for (const z of s.zones) {
    const t = flat(z.k.slice(2));
    const w =
      z.k === 'o' ? (home ? 0 : 1) : z.k === 'k' || z.k === 'r' ? (home && z.k === sd ? 1 : 0) : z.k.startsWith('g:') ? (!home && t === flat(p.gov) ? 2 : 0) : home && t && a.includes(t) ? 2 + t.length : 0;
    if (w > best) {
      best = w;
      fee = z.f ?? null;
    }
  }
  return fee;
}
/** العنوان كامل بمحافظته: للفاتورة وللخريطة */
export const fullAddr = (c: { addr: string; gov?: string }): string => `${c.gov && c.gov !== HOME ? '' : 'بغداد، '}${c.addr}`;
/** اسم المنطقة مثل ما ينحچي */
export const zoneName = (z: Zone): string => (z.k === 'k' ? 'الكرخ' : z.k === 'r' ? 'الرصافة' : z.k === 'o' ? 'خارج بغداد' : z.k.slice(2));
/** أقل وأعلى أجرة عند المحل */
export function feeSpan(s: Pick<Shop, 'fee' | 'zones'>): [number, number] {
  const l = [s.fee, ...(s.zones ?? []).flatMap((z) => (z.f === undefined ? [] : [z.f]))];
  return [Math.min(...l), Math.max(...l)];
}
/** المحل يحسب المحافظات، فلازم نسأل الزبون عن محافظته */
export const asksGov = (l: Pick<Shop, 'zones'>[]): boolean => l.some((s) => s.zones?.some((z) => z.k === 'o' || z.k.startsWith('g:')));
