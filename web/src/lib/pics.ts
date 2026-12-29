// صور الموقع اللي تتبدل من اللوحة: إذا اللوحة حطت صورة تنعرض هي، وإذا لا فالأصلية
import { MEDIA } from './api';
import { facade } from './catalog';
import type { Config, SectorKey } from './config';
import type { Shop } from './types';

export const own = (c: Config, k: string): string | null => (c.pics[k] ? MEDIA + c.pics[k] : null);
/** واجهة المحل */
export const face = (c: Config, s: Shop): string => own(c, `face.${s.id}`) ?? facade(s);
/** غرفة كل قطاع، وكل قطعها من بضاعة السوق. غير غرف الإعلانات، حتى ما تتكرر صورة بالرئيسية */
export const SECTOR_ROOM: Record<SectorKey, string> = { home: 'bw', trade: 'office', serve: 'barber' };
