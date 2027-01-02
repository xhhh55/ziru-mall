// حساب الخريطة: مربعات OpenStreetMap القياسية، بلا مكتبة
import type { Geo } from './types';

export const SIZE = 256;
/** خوادم الخريطة بمكان واحد، حتى تتبدل بشركة ثانية إذا كبر الموقع */
export const TILE = (z: number, x: number, y: number): string => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
export const MIN = 6;
export const MAX = 19;
const lim = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
/** داخل العراق بس، مثل فحص القاعدة */
export const hold = ([a, b]: Geo): Geo => [lim(a, 29, 37.5), lim(b, 38.7, 48.7)];
export const inIraq = (a: number, b: number): boolean => a >= 29 && a <= 37.5 && b >= 38.7 && b <= 48.7;
export function px([lat, lng]: Geo, z: number): [number, number] {
  const n = SIZE * 2 ** z;
  const s = Math.sin((lat * Math.PI) / 180);
  return [((lng + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
}
export function at([x, y]: [number, number], z: number): Geo {
  const n = SIZE * 2 ** z;
  return [(Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI, (x / n) * 360 - 180];
}
/** مركز كل محافظة، حتى تنفتح الخريطة قريبة */
export const CENTER: Record<string, Geo> = {
  بغداد: [33.3152, 44.3661],
  البصرة: [30.5081, 47.7835],
  نينوى: [36.3489, 43.1577],
  أربيل: [36.1911, 44.0092],
  السليمانية: [35.5613, 45.4309],
  دهوك: [36.8679, 42.9885],
  كركوك: [35.4681, 44.3922],
  الأنبار: [33.4206, 43.3078],
  ديالى: [33.7441, 44.6436],
  'صلاح الدين': [34.6071, 43.6782],
  بابل: [32.4637, 44.4199],
  كربلاء: [32.616, 44.0249],
  النجف: [32.0003, 44.3354],
  واسط: [32.5, 45.8333],
  الديوانية: [31.9929, 44.9255],
  المثنى: [31.3323, 45.2944],
  'ذي قار': [31.0439, 46.2575],
  ميسان: [31.8356, 47.1447],
  حلبجة: [35.1778, 45.9861],
};
/** يفتح تطبيق الخرائط على نفس النقطة، ويا الطريق إلها */
export const way = ([a, b]: Geo): string => `https://www.google.com/maps/dir/?api=1&destination=${a},${b}`;
