import type raw from '@/data/catalog.json';

import type { SectorKey } from './config';

export type DeptKey = keyof typeof raw.depts;
export type SpaceKey = keyof typeof raw.spaces | 'clinic' | 'nursery' | 'hotel';

export interface Item {
  id: string;
  /** الاسم */
  n: string;
  d: DeptKey;
  p: number;
  u: string;
  /** اسم صورة من صور السوق */
  im: string | null;
  /** صورة رفعها المحل */
  ph: string | null;
  /** الارتفاع بالسنتيمتر */
  h?: number;
  /** وصف كتبه المحل. بلا قيمة = ينعرض وصف صورة السوق */
  ab?: string;
  /** الباقي بالمحل. بلا قيمة = ما محدد */
  st?: number;
  r?: number;
  rn?: number;
  /** وقت الإضافة */
  c?: number;
  /** السعر قبل التنزيل. يكتبه الخادم بس إذا السعر القديم بقى أسبوع */
  w?: number;
  /** بكم طلب واصل انباعت */
  so?: number;
  /** قطاعاتها إذا حددتها اللوحة */
  sc?: SectorKey[];
  /** صور زيادة رفعها المحل */
  xp?: string[];
  /** ألوانها ومقاساتها. إذا موجودة، السعر أقل سعر بيهم والزبون لازم يختار */
  vs?: Variant[];
}
/** لون، أو مقاس، أو الاثنين */
export interface Choice {
  c?: string;
  /** درجة اللون */
  x?: string;
  s?: string;
}
export interface Variant {
  id: string;
  o: Choice;
  p: number;
  st?: number;
  ph?: string;
  w?: number;
}
/** منطقة توصيل: k الكرخ، r الرصافة، o خارج بغداد، g:محافظة، a:منطقة. بلا f = ما يوصل لها */
export interface Zone {
  k: string;
  f?: number;
}
export interface Place {
  gov: string;
  area: string;
}
/** قسم انضاف من اللوحة */
export interface Extra {
  k: string;
  n: string;
  /** القسم الرئيسي اللي هو بيه. فارغ = قسم رئيسي وحده */
  g: string;
  t: string;
  ph: string | null;
  s: SectorKey[];
}

export interface Shop {
  id: string;
  name: string;
  area: string;
  phone: string;
  hours: string;
  fee: number;
  min: number;
  /** خلال كم يوم يوصّل. 0 نفس اليوم، وبلا قيمة المحل ما حدد */
  eta?: number;
  /** أجرة كل منطقة، إذا تفرق عن الأجرة العامة */
  zones?: Zone[];
  created: number;
  sample: boolean;
  /** محل عرض مدموج بالموقع: يشتغل بس إذا القاعدة ما ردت، وطلبه يبقى بالجهاز */
  local?: boolean;
  items: Item[];
}

export interface Offer extends Item {
  shop: Shop;
  /** هذا لون أو مقاس من مادة: رقم أصله واختياره */
  par?: string;
  o?: Choice;
}

export type Tags = 'video' | 'image' | 'motion';

export interface Ad {
  id: string;
  kind: Tags;
  title: string;
  /** سطر واحد تحت العنوان */
  say?: string;
  /** وين يودّي */
  href: string;
  cta: string;
  src: string | null;
  poster?: string;
  /** نفس الصورة بالطول، للموبايل */
  tall?: string;
  /** نفس الفيديو بالطول */
  tallSrc?: string;
  /** لون الكتابة فوگ الصورة. إذا ماكو، الكتابة على لوحة بيضة */
  ink?: 'k' | 'w';
  /** غرفة جاهزة: قطعها تنضغط فوگ الصورة */
  room?: string;
  /** قطع الإعلان المتحرك */
  pieces: string[];
  shop?: string;
}

export interface Space {
  id: string;
  k: SpaceKey;
  n: string;
  c: string;
  off: boolean;
  b: number;
  items: Record<string, number>;
}

export interface Home {
  name: string;
  wall: string;
  spaces: Space[];
}

export type Status = 'new' | 'ok' | 'prep' | 'ship' | 'done' | 'cancel';

export interface OrderLine {
  n: string;
  u: string;
  p: number;
  q: number;
  d: DeptKey;
  /** رقم المنتج */
  i: string;
  /** المكان */
  r: string;
}

export interface Customer {
  name: string;
  phone: string;
  addr: string;
  floor: string;
  day: number;
  slot: '' | 'am' | 'pm' | 'ev';
  note: string;
  gov?: string;
  area?: string;
  /** مكانه على الخريطة، إذا حدده */
  geo?: Geo;
}
export type Geo = [number, number];

export interface Order {
  id: string;
  shopId: string;
  shopName: string;
  items: OrderLine[];
  fee: number;
  total: number;
  status: Status;
  created: number;
  hist: { s: Status; t: number }[];
  cust: Customer | null;
  rv: Record<string, number>;
  /** ما طلع من هذا الجهاز */
  local: boolean;
  /** نوع المشروع */
  sector?: SectorKey;
  /** السائق، من يطلع الطلب بالطريق */
  drv?: { name: string; phone: string };
  /** ليش انلغى */
  why?: string;
  /** المحل عدّل الكميات */
  edited?: boolean;
  /** كوبون الطلب وكم خصم */
  cp?: { code: string; off: number };
  /** كم رجع للزبون كله */
  refund?: number;
  /** طلبات الإرجاع عليه */
  rets?: Return[];
  /** لشوكت يكدر يرجّع: للعيب، ولتغيير الرأي */
  till?: number;
  mind?: number;
  /** رقم البند ← كم رجع منه */
  gone?: Record<string, number>;
}
export type Why = 'broken' | 'wrong' | 'less' | 'mind' | 'other';
export interface Return {
  id: number;
  st: 'new' | 'ok' | 'done' | 'no' | 'off';
  why: Why;
  /** جواب المحل */
  say: string;
  how: '' | 'money' | 'swap';
  paid: number;
  t: number;
  up: number;
  items: { n: number; name: string; u: string; q: number }[];
}
/** كوبون مفحوص من الخادم */
export interface Coupon {
  code: string;
  kind: 'pct' | 'sum' | 'fee';
  val: number;
  cap: number | null;
  min: number;
  /** لمحل واحد بس */
  shop: string | null;
  name: string;
  till: string;
}

export type Topic = 'order' | 'product' | 'deliver' | 'pay' | 'shop' | 'other';
/** محادثة دعم */
export interface Ticket {
  id: number;
  topic: Topic;
  order: string;
  status: 'open' | 'wait' | 'done';
  t: number;
  msgs: { id: number; us: boolean; who: string; b: string; t: number }[];
}

export interface Address {
  n: string;
  gov: string;
  area: string;
  st: string;
  house: string;
  mark: string;
  floor: string;
  geo?: Geo;
}

export interface Account {
  phone: string;
  /** الرقم مأكد بكود */
  ok: boolean;
  name: string;
  email: string;
  phone2: string;
  kind: string;
  addrs: Address[];
  /** حقول ثانية يستعملها الاستوديو، نحافظ عليها */
  rest: Record<string, unknown>;
}

export interface Notice {
  id: number;
  kind: string;
  ref: string;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
}
