// صور الموقع اللي تتبدل من اللوحة: إذا اللوحة حطت صورة تنعرض هي، وإذا لا فالأصلية
import { MEDIA } from './api';
import { asset } from './base';
import { facade, GROUPS, plain, type Catalog } from './catalog';
import type { Config, SectorKey } from './config';
import type { Shop } from './types';

export function own(c: Config, k: string): string | null {
  /* القسم المضاف صورته وياه، مو بقائمة الصور */
  const p = c.pics[k] ?? c.depts.find((d) => `dept.${d.k}` === k)?.ph;
  return p ? MEDIA + p : null;
}
/** صورة القسم الصغيرة: اللي حطتها اللوحة، وإذا قسم مضاف بلا صورة فأول مادة بيه */
export function deptPic(c: Config, cat: Catalog, k: string): string {
  const mine = own(c, `dept.${k}`);
  if (mine) return mine;
  if (!k.startsWith('x')) return asset(`img/c/${k}-s.webp`);
  const g = GROUPS.find((x) => x.k === k);
  const x = cat.items.find((i) => g?.l.includes(i.d) && (i.ph || i.im));
  return x ? plain(x) : NONE;
}
const NONE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 3 4'%3E%3Crect width='3' height='4' fill='%23e6e6e3'/%3E%3C/svg%3E";
/** واجهة المحل */
export const face = (c: Config, s: Shop): string => own(c, `face.${s.id}`) ?? facade(s);
/** غرفة كل قطاع، وكل قطعها من بضاعة السوق. غير غرف الإعلانات، حتى ما تتكرر صورة بالرئيسية */
export const SECTOR_ROOM: Record<SectorKey, string> = { home: 'bw', trade: 'office', serve: 'barber' };
