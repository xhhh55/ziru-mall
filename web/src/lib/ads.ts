import type { Ad } from './types';
import { asset } from './base';

/** أطول إعلان فيديو: دقيقة وحدة */
export const MAX_AD = 60;
/** الصورة والحركة تبقى هذا الوقت قبل ما يجي اللي بعدها */
export const STILL_AD = 7;

/** صورة قسم بمقاسين */
const scene = (k: string): { src: string; tall: string } => ({ src: asset(`img/c/${k}-w.webp`), tall: asset(`img/c/${k}-t.webp`) });
/** غرفة كل قطعة بيها تنضغط وتنباع */
const room = (k: string): { kind: 'image'; src: null; room: string; ink: 'k'; pieces: string[] } => ({ kind: 'image', src: null, room: k, ink: 'k', pieces: [] });

/** إعلانات المول نفسه. إعلانات المحلات (فيديو، حركة، أو صورة) تجي من لوحة الإدارة وتنعرض قبلها */
export const HOUSE_ADS: Ad[] = [
  { id: 'salon', title: 'بيتك كامل، من\u00a0مكان\u00a0واحد', say: 'قنفات، إنارة، وأرضيات من محلات بغداد. اختارها جاهزة، أو خلي المحلات تسعّرها.', href: '/market/', cta: 'افتح السوق', ...room('salon') },
  { id: 'cafe', title: 'كافيهك جاهز من الكاونتر للكرسي', say: 'كاونتر، كراسي، وإنارة: كلها بقائمة وحدة، وتوصلك أسعارها من المحلات.', href: '/atelier/?r=cafe', cta: 'جهّز كافيهك', ...room('cafe') },
  { id: 'bed', title: 'غرفة نوم كاملة', say: 'السرير والكومدي والإنارة سوا، وكل محل يوصّل قطعه.', href: '/atelier/?r=bed', cta: 'شوف الغرفة', ...room('bed') },
  {
    id: 'tile',
    kind: 'image',
    title: 'مرمر وكاشي وباركيه',
    say: 'اكتب قياس غرفتك، والحاسبة تطلعلك الكمية ويا الهدر.',
    href: '/calculator/',
    cta: 'احسب أرضيتك',
    ...scene('surface'),
    ink: 'k',
    pieces: [],
  },
];
