'use client';
// حالة الموقع كلها بمكان واحد: الكتالوج، السلة، الحساب، الطلبات، والإعلانات.
// أسماء الخزن نفس الاستوديو (tsh_*) حتى السلة والحساب والتصاميم تبقى وحدة بين الصفحتين
import { useSyncExternalStore } from 'react';
import { HOUSE_ADS } from './ads';
import { report } from './oops';
import { arr, latin, num, obj, store, str, uid } from './base';
import { build, cleanShop, guessSpace, isDept, isSpace, setDepts, SPACES, type Catalog } from './catalog';
import { cleanConfig, hrefOf, isSector, type Config, type SectorKey } from './config';
import { MEDIA, pull } from './api';
import type { Live } from './live';
import { poll } from './poll';
import { feeTo, GOVS, HOME } from './zone';
import { cleanQuote, draft, split, type Draft, type Pick_, type Quote } from './quotes';
import type { Account, Ad, Address, Coupon, Customer, Geo, Home, Notice, Offer, Order, OrderLine, Place, Return, Shop, Space, SpaceKey, Status, Ticket, Topic, Why } from './types';

interface State {
  /** wait: قبل ما توصل البضاعة. on: متصل. off: بلا اتصال، بالبضاعة المحفوظة أو بمحلات النموذج إذا ماكو */
  mode: 'wait' | 'on' | 'off';
  cat: Catalog;
  /** اللي تتحكم بيه اللوحة: ترتيب الرئيسية، الصور، التواصل، وإيقاف الطلبات */
  cfg: Config;
  ads: Ad[];
  home: Home;
  fav: Set<string>;
  acct: Account | null;
  guest: boolean;
  orders: Record<string, Order>;
  my: string[];
  notes: Notice[];
  tickets: Ticket[];
  quotes: Quote[];
  /** وين نوصّل: من عنوانه، أو اللي اختاره بالسلة. المنطقة فارغة = بعد ما نعرف */
  place: Place;
}

const H0 = (): Home => ({ name: 'سلتي', wall: 'brick', spaces: [] });
/* الصفحة تبدي بلا محلات: ما نعرض محل قبل ما نتأكد إنه موجود */
const cat0 = build([], true);
const cfg0 = cleanConfig({});
const blank = (): State => ({ mode: 'wait', cat: cat0, cfg: cfg0, ads: HOUSE_ADS, home: H0(), fav: new Set(), acct: null, guest: false, orders: {}, my: [], notes: [], tickets: [], quotes: [], place: { gov: HOME, area: '' } });
const S = blank();
/** نفس اللي انكتب بالصفحة وقت البناء. أي جزء يصحى متأخر يبدي منه، وبعدها ياخذ بيانات الزبون */
const S0: Readonly<State> = blank();

let version = 0;
const subs = new Set<() => void>();
const emit = (): void => {
  version++;
  subs.forEach((f) => f());
};
const subscribe = (f: () => void): (() => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
/** أي تغيير بالحالة يعيد رسم اللي يستعملها */
export function useMall(): Readonly<State> {
  const v = useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
  return v ? S : S0;
}
export const mall = (): Readonly<State> => S;

/* ---------- رسالة قصيرة أسفل الشاشة ---------- */
export interface Toast {
  id: number;
  text: string;
  act?: { label: string; run: () => void };
}
let toastNow: Toast | null = null;
const toastSubs = new Set<() => void>();
export function toast(text: string, act?: Toast['act']): void {
  toastNow = act ? { id: Date.now(), text, act } : { id: Date.now(), text };
  toastSubs.forEach((f) => f());
}
export const useToast = (): Toast | null =>
  useSyncExternalStore(
    (f) => {
      toastSubs.add(f);
      return () => toastSubs.delete(f);
    },
    () => toastNow,
    () => null,
  );

/* ---------- اختيار اللون والمقاس ---------- */
export interface Pick1 {
  x: Offer;
  q: number;
  /** سطر بالسلة يتبدل بالخيار الجديد */
  swap?: { space: string; id: string };
}
let pickNow: Pick1 | null = null;
const pickSubs = new Set<() => void>();
export function pick(p: Pick1 | null): void {
  pickNow = p;
  pickSubs.forEach((f) => f());
}
export const usePick = (): Pick1 | null =>
  useSyncExternalStore(
    (f) => {
      pickSubs.add(f);
      return () => pickSubs.delete(f);
    },
    () => pickNow,
    () => null,
  );

/* ---------- تنظيف البيانات المخزونة ---------- */
/** داخل العراق بس، مثل فحص القاعدة */
export const cleanGeo = (v: unknown): Geo | null => {
  const [a, b] = arr(v);
  return typeof a === 'number' && typeof b === 'number' && a >= 29 && a <= 37.5 && b >= 38.7 && b <= 48.7 ? [Math.round(a * 1e5) / 1e5, Math.round(b * 1e5) / 1e5] : null;
};
const qty = (n: unknown): number => num(n, 0, 99999);
function cleanHome(v: unknown): Home {
  const h = obj(v);
  return {
    name: str(h.name || 'سلتي', 30),
    wall: str(h.wall || 'brick', 10),
    spaces: arr(h.spaces)
      .map(obj)
      .filter((s) => isSpace(s.k))
      .slice(0, 40)
      .map((s): Space => {
        const k = s.k as SpaceKey;
        return {
          id: str(s.id, 40).replace(/[^\w-]/g, '') || uid('r'),
          k,
          n: str(s.n || SPACES[k].n, 24),
          c: /^#[0-9a-f]{6}$/i.test(String(s.c)) ? String(s.c) : '#111111',
          off: !!s.off,
          b: qty(s.b),
          items: Object.fromEntries(
            Object.entries(obj(s.items))
              .map(([id, q]): [string, number] => [id.slice(0, 60), qty(q)])
              .filter(([, q]) => q > 0),
          ),
        };
      }),
  };
}
const STATUS: Status[] = ['new', 'ok', 'prep', 'ship', 'done', 'cancel'];
export const STAGES: [Status, string][] = [
  ['new', 'جديد'],
  ['ok', 'مقبول'],
  ['prep', 'يتجهّز'],
  ['ship', 'بالطريق'],
  ['done', 'وصل'],
];
const okStatus = (s: unknown): Status => (STATUS.includes(s as Status) ? (s as Status) : 'new');
const cleanCust = (v: unknown): Customer => {
  const c = obj(v);
  const slot = str(c.slot, 2);
  return {
    name: str(c.name, 60),
    phone: str(c.phone, 24),
    addr: str(c.addr, 190),
    floor: str(c.floor, 20),
    day: num(c.day),
    slot: slot === 'am' || slot === 'pm' || slot === 'ev' ? slot : '',
    note: str(c.note, 200),
    ...(c.area ? { area: str(c.area, 40), gov: str(c.gov || HOME, 20) } : {}),
    ...(cleanGeo(c.geo) ? { geo: cleanGeo(c.geo)! } : {}),
  };
};
const WHYS: Why[] = ['broken', 'wrong', 'less', 'mind', 'other'];
const RST: Return['st'][] = ['new', 'ok', 'done', 'no', 'off'];
const cleanReturn = (v: unknown): Return => {
  const r = obj(v);
  return {
    id: num(r.id),
    st: RST.includes(r.st as Return['st']) ? (r.st as Return['st']) : 'new',
    why: WHYS.includes(r.why as Why) ? (r.why as Why) : 'other',
    say: str(r.say, 300),
    how: r.how === 'money' || r.how === 'swap' ? r.how : '',
    paid: num(r.paid),
    t: num(r.t),
    up: num(r.up),
    items: arr(r.items)
      .map(obj)
      .map((i) => ({ n: num(i.n), name: str(i.name, 70), u: str(i.u, 14), q: num(i.q) })),
  };
};
export function cleanOrder(v: unknown): Order | null {
  const o = obj(v);
  const id = str(o.id, 16);
  if (!id) return null;
  return {
    id,
    shopId: str(o.shopId, 40),
    shopName: str(o.shopName, 50),
    items: arr(o.items)
      .slice(0, 100)
      .map(obj)
      .map(
        (i): OrderLine => ({
          n: str(i.n, 70),
          u: str(i.u, 14),
          p: num(i.p),
          q: num(i.q),
          d: isDept(i.d) ? i.d : 'decor',
          i: str(i.i, 60),
          r: str(i.r, 24),
        }),
      ),
    fee: num(o.fee),
    total: num(o.total),
    status: okStatus(o.status),
    created: num(o.created),
    hist: arr(o.hist)
      .slice(-20)
      .map(obj)
      .map((h) => ({ s: okStatus(h.s), t: num(h.t) })),
    cust: o.cust ? cleanCust(o.cust) : null,
    rv: Object.fromEntries(Object.entries(obj(o.rv)).map(([k, n]): [string, number] => [k, num(n, 0, 5)])),
    local: !!o.local,
    ...(isSector(o.sector) ? { sector: o.sector } : {}),
    ...(obj(o.drv).name ? { drv: { name: str(obj(o.drv).name, 60), phone: str(obj(o.drv).phone, 24) } } : {}),
    ...(o.why ? { why: str(o.why, 200) } : {}),
    ...(o.edited ? { edited: true } : {}),
    ...(obj(o.cp).code ? { cp: { code: str(obj(o.cp).code, 16), off: num(obj(o.cp).off) } } : {}),
    ...(o.refund ? { refund: num(o.refund) } : {}),
    ...(o.till ? { till: num(o.till), mind: num(o.mind) } : {}),
    ...(o.gone ? { gone: Object.fromEntries(Object.entries(obj(o.gone)).map(([k, n]): [string, number] => [k, num(n)])) } : {}),
    ...(arr(o.rets).length ? { rets: arr(o.rets).map(cleanReturn) } : {}),
  };
}
export const FLOORS = ['أرضي', 'الأول', 'الثاني', 'الثالث', 'الرابع وفوق'];
export const cleanAddr = (v: unknown): Address => {
  const a = obj(v);
  return {
    n: str(a.n || a.area, 20),
    gov: GOVS.includes(String(a.gov)) ? String(a.gov) : HOME,
    area: str(a.area, 40),
    st: str(a.st, 40),
    house: str(a.house, 12),
    mark: str(a.mark, 120),
    floor: FLOORS.includes(String(a.floor)) ? String(a.floor) : FLOORS[0]!,
    ...(cleanGeo(a.geo) ? { geo: cleanGeo(a.geo)! } : {}),
  };
};
export const addrLine = (a: Address): string => [a.gov !== HOME ? a.gov : '', a.area, a.st, a.house && `دار ${a.house}`, a.mark].filter(Boolean).join('، ').slice(0, 190);
export const okMail = (m: string): boolean => /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(m);
function cleanAcct(phone: string, ok: boolean, v: unknown): Account {
  const { name, email, phone2, kind, addrs, phone: _p, ...rest } = obj(v);
  void _p;
  return {
    phone,
    ok,
    name: str(name, 60),
    email: okMail(str(email, 80)) ? str(email, 80) : '',
    phone2: /^07\d{9}$/.test(String(phone2)) ? String(phone2) : '',
    kind: str(kind, 5),
    addrs: arr(addrs)
      .filter((a) => obj(a).area)
      .slice(0, 6)
      .map(cleanAddr),
    rest,
  };
}

/* ---------- السلة ---------- */
let live: Live | null = null;
let cartT = 0;
let cartU = '';
let pushT: ReturnType<typeof setTimeout> | undefined;
function keepHome(): void {
  store.set('tsh_home', { ...S.home, t: cartT, u: cartU });
  emit();
}
async function pushCart(): Promise<void> {
  clearTimeout(pushT);
  pushT = undefined;
  if (live?.me) await live.cart({ ...S.home, t: cartT }).catch((e: unknown) => console.warn(e));
}
function saveHome(): void {
  cartT = Date.now();
  S.home = { ...S.home };
  keepHome();
  if (S.acct?.ok) {
    clearTimeout(pushT);
    pushT = setTimeout(() => void pushCart(), 1200);
  }
}
/** سلة الزائر تندمج ويا سلة حسابه أول ما يدخل، وبعدها الأحدث هي الصح */
function syncCart(remote: unknown): void {
  const me = S.acct?.phone ?? '';
  const rt = num(obj(remote).t, 0, 1e15);
  const rc = remote ? cleanHome(remote) : null;
  let push = false;
  if (cartU && cartU !== me) {
    S.home = rc ?? H0();
    cartT = rt;
  } else if (!cartU && lines().length) {
    for (const s of rc?.spaces ?? []) {
      const m = S.home.spaces.find((q) => q.k === s.k && q.n === s.n);
      if (m) for (const [k, v] of Object.entries(s.items)) m.items[k] = Math.max(m.items[k] ?? 0, v);
      else S.home.spaces.push(s);
    }
    cartT = Date.now();
    push = true;
  } else if (rc && rt > cartT) {
    S.home = rc;
    cartT = rt;
  } else push = cartT > rt;
  cartU = me;
  keepHome();
  if (push) void pushCart();
}
export interface Line {
  x: Offer;
  q: number;
  s: Space;
}
export const lines = (home: Home = S.home): Line[] =>
  home.spaces.filter((s) => !s.off).flatMap((s) => Object.entries(s.items).flatMap(([id, q]) => (S.cat.byId.has(id) ? [{ x: S.cat.byId.get(id)!, q, s }] : [])));
/** كم بالسلة منها، ومن كل ألوانها ومقاساتها */
export const inCart = (id: string, home: Home = S.home): number => {
  const ids = [id, ...(S.cat.kids.get(id) ?? []).map((k) => k.id)];
  return home.spaces.reduce((a, s) => a + ids.reduce((b, i) => b + (s.items[i] ?? 0), 0), 0);
};
export interface Basket {
  shop: Shop;
  l: Line[];
  sub: number;
  /** أجرة التوصيل لهذا العنوان */
  fee: number;
  /** المحل ما يوصل لهذا العنوان */
  far: boolean;
  /** مادة بعده ما اختار لونها أو مقاسها */
  pick: boolean;
}
/** السلة مجمّعة حسب المحل: كل محل يستلم طلبه بس */
export function byShop(at: Place = S.place): Basket[] {
  const m = new Map<string, Basket>();
  for (const r of lines()) {
    const f = feeTo(r.x.shop, at);
    const g = m.get(r.x.shop.id) ?? { shop: r.x.shop, l: [], sub: 0, fee: f ?? 0, far: f === null, pick: false };
    if (r.x.vs) g.pick = true;
    g.l.push(r);
    g.sub += r.x.p * r.q;
    m.set(r.x.shop.id, g);
  }
  return [...m.values()];
}
function spaceFor(x: Offer): Space {
  const k = guessSpace(x);
  const found = S.home.spaces.find((s) => s.k === k);
  if (found) return found;
  const s: Space = { id: uid('r'), k, n: SPACES[k].n, c: '#111111', off: false, b: 0, items: {} };
  S.home.spaces.push(s);
  return s;
}
export function add(id: string, q = 1, quiet = false): void {
  let x = S.cat.byId.get(id);
  if (!x) return;
  const kids = S.cat.kids.get(id);
  if (kids) {
    const have = kids.filter((k) => k.st !== 0);
    /* اختيار واحد بس، أو إضافة مجموعة كاملة: الأرخص من الموجود، ويبدّله من السلة */
    if (have.length && !quiet && kids.length > 1) return pick({ x, q });
    x = [...(have.length ? have : kids)].sort((a, b) => a.p - b.p)[0]!;
    if (!x) return toast('خلصت من المحل');
    id = x.id;
  }
  if (x.st === 0) return toast(`${x.n} خلصت من المحل`);
  const s = spaceFor(x);
  s.items = { ...s.items, [id]: qty((s.items[id] ?? 0) + q) };
  saveHome();
  if (!quiet) toast(`${x.n} صارت بالسلة`);
}
export function setQty(space: string, id: string, q: number): void {
  const s = S.home.spaces.find((v) => v.id === space);
  if (!s) return;
  const { [id]: _old, ...others } = s.items;
  void _old;
  s.items = qty(q) > 0 ? { ...s.items, [id]: qty(q) } : others;
  if (!Object.keys(s.items).length) S.home.spaces = S.home.spaces.filter((v) => v !== s);
  saveHome();
}

/** نفس المواد من محلات ثانية: يحسب السعر والتوصيل والحد الأدنى */
export interface Saving {
  save: number;
  swaps: { from: Offer; to: Offer; q: number }[];
  before: number;
  after: number;
}
export function saver(): Saving | null {
  const q = new Map<string, number>();
  for (const r of lines()) q.set(r.x.id, (q.get(r.x.id) ?? 0) + r.q);
  const at = [...q.keys()].map((id) => S.cat.byId.get(id)!);
  if (!at.length) return null;
  const n = at.map((x) => q.get(x.id)!);
  const alt = at.map((x, i) => S.cat.same(x).filter((y) => y.id === x.id || y.st === undefined || y.st >= n[i]!));
  const cost = (a: Offer[]): { c: number; low: number } => {
    const m = new Map<Shop, number>();
    let c = 0;
    a.forEach((x, i) => {
      c += x.p * n[i]!;
      m.set(x.shop, (m.get(x.shop) ?? 0) + x.p * n[i]!);
    });
    let low = 0;
    for (const [s, v] of m) {
      c += feeTo(s, S.place) ?? 1e7;
      if (s.min && v < s.min) low++;
    }
    return { c, low };
  };
  const base = cost(at);
  let cur = at;
  let best = base;
  const tryIt = (t: Offer[]): boolean => {
    const v = cost(t);
    if (v.c >= best.c || v.low > best.low) return false;
    cur = t;
    best = v;
    return true;
  };
  for (let round = 0, better = true; better && round < 12; round++) {
    better = false;
    alt.forEach((list, i) => {
      for (const y of list) if (y.id !== cur[i]!.id && tryIt(cur.map((x, j) => (j === i ? y : x)))) better = true;
    });
    const ids = [...new Set(cur.map((x) => x.shop.id))];
    for (const a of ids)
      for (const b of ids) {
        if (a === b) continue;
        const moved = cur.map((x, i) => (x.shop.id === a ? alt[i]!.find((z) => z.shop.id === b) : x));
        if (moved.every((x): x is Offer => !!x) && tryIt(moved)) better = true;
      }
  }
  const save = base.c - best.c;
  if (save < 500) return null;
  const count = (a: Offer[]): number => new Set(a.map((x) => x.shop.id)).size;
  return { save, swaps: at.flatMap((x, i) => (x.id === cur[i]!.id ? [] : [{ from: x, to: cur[i]!, q: n[i]! }])), before: count(at), after: count(cur) };
}
export function applySaving(v: Saving): void {
  const m = new Map(v.swaps.map((s) => [s.from.id, s.to.id]));
  for (const s of S.home.spaces) {
    if (s.off) continue;
    const next: Record<string, number> = {};
    for (const [k, q] of Object.entries(s.items)) next[m.get(k) ?? k] = (next[m.get(k) ?? k] ?? 0) + q;
    s.items = next;
  }
  saveHome();
}

/* ---------- المحفوظات ---------- */
let favP: Record<string, boolean> = {};
let favBusy = false;
async function flushFav(): Promise<void> {
  if (!live?.me || favBusy) return;
  favBusy = true;
  try {
    for (const [id, on] of Object.entries(favP)) {
      await live.fav(id, on);
      if (favP[id] === on) delete favP[id];
    }
    store.set('tsh_favp', favP);
  } catch (e) {
    console.warn(e);
  }
  favBusy = false;
}
function keepFav(): void {
  store.set('tsh_fav', [...S.fav]);
  store.set('tsh_favp', favP);
  emit();
}
export function toggleFav(id: string): void {
  const on = !S.fav.has(id);
  if (on && S.fav.size >= 300) return toast('المحفوظات وصلت 300، احذف شي قديم');
  S.fav = on ? new Set([id, ...S.fav]) : new Set([...S.fav].filter((k) => k !== id));
  favP[id] = on;
  keepFav();
  void flushFav();
}
async function syncFav(l: Live): Promise<void> {
  const me = S.acct?.phone ?? '';
  const by = store.get('tsh_favu');
  if (by && by !== me) {
    favP = {};
    S.fav = new Set();
  } else if (!by) for (const k of S.fav) favP[k] ??= true;
  const set = new Set(await l.favs());
  for (const [k, on] of Object.entries(favP)) on ? set.add(k) : set.delete(k);
  S.fav = set;
  store.set('tsh_favu', me);
  keepFav();
  void flushFav();
}

/* ---------- وين نوصّل ---------- */
export function setPlace(p: Place): void {
  S.place = { gov: GOVS.includes(p.gov) ? p.gov : HOME, area: p.area.trim().slice(0, 40) };
  store.set('zm_place', S.place);
  emit();
}
/** آخر منطقة اختارها، وإذا ماكو فأول عنوان عنده */
function locate(): void {
  const p = obj(store.get('zm_place'));
  const a = addresses()[0];
  S.place = p.area ? { gov: GOVS.includes(String(p.gov)) ? String(p.gov) : HOME, area: str(p.area, 40) } : a ? { gov: a.gov, area: a.area } : { gov: HOME, area: '' };
}

/* ---------- الحساب ---------- */
export const addresses = (): Address[] =>
  S.acct?.addrs.length
    ? S.acct.addrs
    : arr(store.get('tsh_addrs'))
        .filter((a) => obj(a).area)
        .slice(0, 6)
        .map(cleanAddr);
export const lastCust = (): { name: string; phone: string } => {
  const c = obj(store.get('tsh_cust'));
  return { name: S.acct?.name || str(c.name, 60), phone: S.acct?.phone || str(c.phone, 24) };
};
export const passGate = (): void => {
  S.guest = true;
  store.set('zm_in', 1);
  emit();
};
/** دخل قبل بهذا الجهاز، بحساب أو زائر */
export const wasInside = (): boolean => !!store.get('zm_in') || !!store.get('tsh_acct') || !!store.get('tsh_c');
export async function sms(): Promise<boolean> {
  return (await ready).smsOn().catch(() => false);
}
export async function sendCode(phone: string): Promise<void> {
  await (await ready).send(phone);
}
function enter(l: Live): void {
  if (!l.me) return;
  S.acct = cleanAcct(l.me.phone, true, l.me.data);
  store.set('zm_in', 1);
  locate();
  syncCart(l.me.cart);
  void syncFav(l).catch((e: unknown) => console.warn(e));
  void loadNotes();
}
export async function verifyCode(phone: string, code: string): Promise<Account> {
  const l = await ready;
  await l.verify(phone, code);
  enter(l);
  await pullOrders();
  emit();
  return S.acct!;
}
/** حساب محفوظ على هذا الجهاز بس، لحد ما يشتغل كود التحقق */
export const localAccount = (): Account | null => {
  const a = obj(store.get('tsh_acct'));
  return typeof a.phone === 'string' && /^07\d{9}$/.test(a.phone) ? cleanAcct(a.phone, false, a) : null;
};
export async function saveAccount(a: Account): Promise<void> {
  const { phone, ok, rest, ...data } = a;
  const clean = cleanAcct(phone, ok, { ...rest, ...data });
  const row = { ...clean.rest, name: clean.name, email: clean.email, phone2: clean.phone2, kind: clean.kind, addrs: clean.addrs };
  if (ok) await (await ready).save(row);
  else store.set('tsh_acct', { phone, ...row });
  S.acct = clean;
  store.set('zm_in', 1);
  store.set('tsh_cust', { name: clean.name, phone, addr: clean.addrs[0] ? addrLine(clean.addrs[0]) : '' });
  if (clean.addrs.length) store.set('tsh_addrs', clean.addrs);
  emit();
}
export async function signOut(): Promise<void> {
  const a = S.acct;
  if (a?.ok) {
    await pushCart();
    await live?.out(true);
  }
  for (const k of ['tsh_acct', 'tsh_cust', 'tsh_addrs', 'zm_place', 'zm_in', 'zm_seen', 'zm_quote', ...(a?.ok ? ['tsh_home', 'tsh_fav', 'tsh_favp', 'tsh_favu', 'tsh_myorders', 'tsh_info', 'zm_q'] : [])]) store.del(k);
}
export async function deleteAccount(): Promise<void> {
  await live?.drop();
  await signOut();
}

/* ---------- الطلبات ---------- */
const saveLocal = (): void =>
  void store.set(
    'tsh_orders',
    Object.values(S.orders).filter((o) => o.local),
  );
const newCode = (): string => Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[x % 31]).join('');
const tries = new Map<string, string>();
export interface Placed {
  made: string[];
  bad: string[];
  why: string;
}
/** كل محل طلب منفصل. إذا انقطع النت بعد الإرسال، المحاولة الثانية ترسل نفس الرقم فما يتكرر الطلب */
/* ---------- الكوبون ---------- */
/** نفس حساب الخادم بالضبط (private.cp_off): النسبة لأقرب 250، وما تتجاوز سقفها */
export const offOf = (c: Coupon, goods: number, fee: number): number =>
  c.kind === 'fee' ? fee : c.kind === 'sum' ? Math.min(c.val, Math.round(goods * 100) / 100) : Math.min(Math.round((goods * c.val) / 100 / 250) * 250, c.cap ?? goods, goods);
/** كم يخصم من كل محل بالسلة. المبلغ الثابت ينخصم من طلب واحد: اللي يستفيد أكثر */
export function couponFor(c: Coupon | null, g: Basket[]): Map<string, number> {
  if (!c) return new Map();
  const l = g
    .filter((b) => !b.shop.local && !b.far && (!c.shop || c.shop === b.shop.id) && b.sub >= c.min)
    .map((b): [string, number] => [b.shop.id, offOf(c, b.sub, b.fee)])
    .filter((x) => x[1] > 0);
  return new Map(c.kind === 'sum' ? l.sort((a, b) => b[1] - a[1]).slice(0, 1) : l);
}
/** الخادم يجاوب: الكوبون، أو ليش ما يمشي */
export async function checkCoupon(code: string): Promise<Coupon | string> {
  const r = obj(await (await ready).coupon(latin(code).trim().toUpperCase()));
  if (r.e || !r.code) return str(r.e, 12) || 'cp_none';
  return {
    code: str(r.code, 16),
    kind: r.kind === 'sum' || r.kind === 'fee' ? r.kind : 'pct',
    val: num(r.val),
    cap: r.cap ? num(r.cap) : null,
    min: num(r.min),
    shop: r.shop ? str(r.shop, 40) : null,
    name: str(r.name, 50),
    till: str(r.till, 10),
  };
}
export async function checkout(cust: Omit<Customer, 'note'>, skip: Set<string>, notes: Record<string, string>, sector: SectorKey, cp: Coupon | null = null): Promise<Placed> {
  const out: Placed = { made: [], bad: [], why: '' };
  const info = obj(store.get('tsh_info'));
  const at: Place = { gov: cust.gov ?? HOME, area: cust.area ?? '' };
  const go = byShop(at).filter((g) => !skip.has(g.shop.id) && !g.far && !g.pick);
  const cut = couponFor(cp, go);
  for (const g of go) {
    const now = Date.now();
    const off = cut.get(g.shop.id) ?? 0;
    const o: Order = {
      id: newCode(),
      shopId: g.shop.id,
      shopName: g.shop.name,
      items: g.l.map((r) => ({ n: r.x.n, u: r.x.u, p: r.x.p, q: r.q, d: r.x.d, i: r.x.id, r: r.s.n })),
      fee: g.fee,
      total: g.sub + g.fee - off,
      status: 'new',
      created: now,
      hist: [{ s: 'new', t: now }],
      cust: cleanCust({ ...cust, note: notes[g.shop.id] }),
      rv: {},
      local: !!g.shop.local,
      sector,
      ...(off ? { cp: { code: cp!.code, off } } : {}),
    };
    try {
      if (!o.local) {
        const k = JSON.stringify([o.shopId, o.items, o.cust, o.cp, o.fee]);
        o.id = tries.get(k) ?? o.id;
        tries.set(k, o.id);
        const saved = cleanOrder(await (await ready).place(off ? { ...o, cp: cp!.code, off } : o));
        if (saved) Object.assign(o, saved);
        tries.delete(k);
      }
      S.orders[o.id] = o;
      out.made.push(o.id);
      info[o.id] = { cust: o.cust };
      for (const r of g.l) delete r.s.items[r.x.id];
    } catch (e) {
      console.warn(e);
      out.why = e instanceof Error ? e.message : '';
      /* الأجوبة المعروفة كلمة وحدة (نفد، تغيّر السعر). غيرها خلل، وهذا أهم مكان نعرف بيه */
      if (!/^[a-z_]{2,16}$/.test(out.why)) report(e, 'checkout');
      out.bad.push(g.shop.name);
    }
  }
  S.home.spaces = S.home.spaces.filter((s) => Object.keys(s.items).length);
  S.my = [...out.made, ...S.my];
  store.set(
    'tsh_info',
    Object.fromEntries(
      S.my
        .filter((i) => info[i])
        .slice(0, 60)
        .map((i) => [i, info[i]]),
    ),
  );
  store.set('tsh_myorders', S.my);
  saveLocal();
  saveHome();
  return out;
}
export const orderCust = (o: Order): Customer | null => {
  const c = obj(obj(store.get('tsh_info'))[o.id]).cust;
  return c ? cleanCust(c) : o.cust;
};
export async function cancelOrder(o: Order): Promise<void> {
  if (o.local) S.orders[o.id] = { ...o, status: 'cancel', hist: [...o.hist, { s: 'cancel', t: Date.now() }] };
  else {
    const r = cleanOrder(await (await ready).cancel(o.id));
    if (r) S.orders[r.id] = r;
  }
  saveLocal();
  emit();
}
/* ---------- الإرجاع ---------- */
const putOrder = (v: unknown): void => {
  const r = cleanOrder(v);
  if (r) S.orders[r.id] = r;
  saveLocal();
  emit();
};
/** i: رقم البند بالطلب من 1، والكمية */
export const askReturn = async (o: Order, why: Why, note: string, items: { n: number; q: number }[], pics: string[]): Promise<void> =>
  putOrder(
    await (await ready).askReturn(
      o.id,
      { why, note, items },
      pics.map((p) => p.slice(p.indexOf(',') + 1)),
    ),
  );
export const stopReturn = async (id: number): Promise<void> => putOrder(await (await ready).stopReturn(id));
export const law = async (): Promise<unknown> => (await ready).law();
export async function rate(o: Order, product: string, stars: number, text: string): Promise<void> {
  await (await ready).rate(o.id, product, stars, text);
  S.orders[o.id] = { ...o, rv: { ...S.orders[o.id]?.rv, [product]: stars } };
  emit();
}
/* ---------- الدعم ---------- */
const TOPICS: Topic[] = ['order', 'product', 'deliver', 'pay', 'shop', 'other'];
function cleanTicket(v: unknown): Ticket | null {
  const t = obj(v);
  const id = num(t.id);
  if (!id) return null;
  return {
    id,
    topic: TOPICS.includes(t.topic as Topic) ? (t.topic as Topic) : 'other',
    order: str(t.order, 16),
    status: t.status === 'done' ? 'done' : t.status === 'wait' ? 'wait' : 'open',
    t: num(t.t),
    msgs: arr(t.msgs)
      .map(obj)
      .map((m) => ({ id: num(m.id), us: m.us === true, who: str(m.who, 60), b: str(m.b, 1000), t: num(m.t) })),
  };
}
/** محادثات هذا الزبون مع الإدارة، من جهازه أو من حسابه */
export async function loadTickets(): Promise<void> {
  const l = await ready;
  if (!l.known) return;
  S.tickets = (await l.tickets()).map(cleanTicket).filter((t): t is Ticket => !!t);
  emit();
}
export async function openTicket(t: { name: string; phone: string; topic: Topic; order: string; body: string }): Promise<number> {
  const id = num(await (await ready).openTicket(t));
  store.set('tsh_cust', { ...obj(store.get('tsh_cust')), name: t.name, phone: t.phone });
  await loadTickets();
  return id;
}
export async function sayTicket(id: number, text: string): Promise<void> {
  await (await ready).sayTicket(id, text);
  await loadTickets();
}
/** تقييمات المادة وكل ألوانها ومقاساتها */
export const reviews = async (product: string): Promise<Awaited<ReturnType<Live['reviews']>>> => (await ready).reviews([product, ...(S.cat.kids.get(product) ?? []).map((k) => k.id)]);
/* ---------- تسعيرة المشروع ---------- */
/** جهاز ما طلب تسعيرة قبل ما يسأل الخادم عنها */
const asked = (): boolean => !!store.get('zm_q') || !!live?.me;
export async function loadQuotes(): Promise<void> {
  const l = await ready;
  if (!l.known) return;
  S.quotes = (await l.quotes()).map(cleanQuote).filter((q): q is Quote => !!q);
  emit();
}
const hold = (q: Quote | null): void => {
  if (q) S.quotes = [q, ...S.quotes.filter((x) => x.id !== q.id)];
  emit();
};
/** أي زر بالموقع يفتح تسعيرة: يحط اللي يعرفه بالمسودة */
export const ask = (d: Partial<Draft>): void => void store.set('zm_quote', draft(d));
/** يرجّع رقمها. نفس المسودة ترسل نفس الرقم، فإذا انقطع النت ما تتكرر */
export async function askQuote(d: Draft, c: { name: string; phone: string }, pics: string[]): Promise<string> {
  const id = d.id || `Q${newCode().slice(1)}`;
  store.set('zm_quote', { ...d, id });
  const q = cleanQuote(await (await ready).askQuote({ ...d, id, ...c }, pics));
  if (!q) throw new Error('bad');
  store.set('zm_q', 1);
  store.del('zm_quote');
  store.set('tsh_cust', { ...obj(store.get('tsh_cust')), ...c });
  hold(q);
  return q.id;
}
export const quotePhotos = async (id: string): Promise<string[]> => (await (await ready).quotePhotos(id)).map((b) => `data:image/${b.startsWith('UklG') ? 'webp' : 'jpeg'};base64,${b}`);
export async function closeQuote(id: string): Promise<void> {
  await (await ready).closeQuote(id);
  await loadQuotes();
}
/** كل محل اختاره الزبون يصير إله طلب، بسعر عرضه */
export async function takeOffers(q: Quote, p: Pick_, c: Pick<Customer, 'addr' | 'floor' | 'day' | 'slot' | 'geo'>): Promise<string[]> {
  const picks = split(q, p).parts.map((x) => ({ o: x.o.id, t: x.o.total, l: x.l.map((i) => i + 1) }));
  const made = (await (await ready).takeOffers(q.id, picks, { ...c, note: '' })).map(cleanOrder).filter((o): o is Order => !!o);
  const info = obj(store.get('tsh_info'));
  for (const o of made) {
    S.orders[o.id] = o;
    info[o.id] = { cust: o.cust };
  }
  const ids = made.map((o) => o.id);
  S.my = [...ids, ...S.my.filter((i) => !ids.includes(i))];
  store.set('tsh_myorders', S.my);
  store.set('tsh_info', info);
  void loadQuotes().catch((e: unknown) => console.warn(e));
  emit();
  return ids;
}
/** التنبيه على الجهاز: الاشتراك يروح للقاعدة ويا رمز هذا الجهاز */
export const pushKey = async (): Promise<string> => (await ready).pushKey();
export const pushMe = async (s: unknown, news: boolean | null = null): Promise<void> => void (await (await ready).pushMe(s, news));
export const pushStop = async (e: string): Promise<void> => void (await (await ready).pushStop(e));
async function pullOrders(): Promise<void> {
  if (!live?.known) return;
  const l = (await live.mine()).map(cleanOrder).filter((o): o is Order => !!o);
  for (const o of l) S.orders[o.id] = o;
  const more = l.map((o) => o.id).filter((i) => !S.my.includes(i));
  if (more.length) {
    S.my = [...S.my, ...more];
    store.set('tsh_myorders', S.my);
  }
  emit();
}
async function loadNotes(): Promise<void> {
  if (!live?.me) return;
  S.notes = (await live.notes()).map(obj).map((n) => ({
    id: num(n.id),
    kind: str(n.kind, 20),
    ref: str(n.ref, 60),
    title: str(n.title, 120),
    body: str(n.body, 300),
    read: !!n.read,
    created_at: str(n.created_at, 40),
  }));
  emit();
}
export async function readNotes(): Promise<void> {
  const top = S.notes[0]?.id;
  if (!top || S.notes.every((n) => n.read) || !live) return;
  await live.seen(top);
  S.notes = S.notes.map((n) => ({ ...n, read: true }));
  emit();
}

/* ---------- الإعلانات ---------- */
/** إعلان من لوحة الإدارة: فيديو أو صورة، وما يودّي لبرّا الموقع أبداً */
function cleanAd(v: unknown, media: string): Ad | null {
  const a = obj(v);
  if (a.on === false) return null;
  const file = (f: unknown): string | null => (typeof f === 'string' && /^[\w-]{6,80}$/.test(f) ? `${media}ads/${f}` : null);
  const up = file(a.up);
  const tall = file(a.tall);
  const film = a.kind === 'video';
  const pieces = arr(a.p)
    .filter((k): k is string => typeof k === 'string' && /^\w+$/.test(k))
    .slice(0, 4);
  const title = str(a.t, 40);
  if (!up && !(title && pieces.length)) return null;
  const say = str(a.say, 90).trim();
  return {
    id: str(a.id, 40),
    kind: up ? (film ? 'video' : 'image') : 'motion',
    title,
    ...(say ? { say } : {}),
    href: hrefOf(a.go) ?? '/stores/',
    cta: str(a.cta, 20).trim() || 'شوف العرض',
    src: up,
    ...(tall ? (film ? { tallSrc: tall } : { tall }) : {}),
    ...(up && (a.ink === 'k' || a.ink === 'w') ? { ink: a.ink } : {}),
    pieces,
  };
}

/* ---------- التشغيل ---------- */
let begun = false;
/** وصلت بضاعة حقيقية: من القاعدة أو من آخر نسخة محفوظة */
let has = false;
let openLive!: (l: Live) => void;
let failLive!: (e: unknown) => void;
const ready = new Promise<Live>((y, n) => {
  openLive = y;
  failLive = n;
});
ready.catch(() => undefined);

/** الإعدادات أول: الأقسام المضافة لازم تنعرف قبل ما تنقرا بضاعتها */
function site(v: unknown, media: string, shops: unknown): void {
  const r = obj(v);
  S.cfg = cleanConfig(r);
  setDepts(S.cfg.depts);
  const list = arr(shops)
    .map((s) => cleanShop(s, media))
    .filter((s): s is Shop => !!s);
  S.cat = build(list, S.cfg.hide);
  const off = new Set(arr(obj(r.ads).off).map(String));
  const house = HOUSE_ADS.filter((a) => !off.has(a.id));
  const mine = arr(obj(r.ads).list)
    .map((a) => cleanAd(a, media))
    .filter((a): a is Ad => !!a);
  /* إعلانات المحلات من اللوحة أول، وبعدها إعلانات المول */
  S.ads = [...mine, ...house].slice(0, 10);
}

/** القاعدة ما ردت. إذا ماكو نسخة محفوظة تبين محلات النموذج، والشريط يگول هذا الشي */
function lost(): void {
  S.mode = 'off';
  if (!has) S.cat = build([], false);
  emit();
}

/** ينادى مرة وحدة من أول صفحة تفتح */
export function start(): void {
  if (begun) return;
  begun = true;
  const saved = obj(store.get('tsh_home'));
  S.home = cleanHome(saved);
  cartT = num(saved.t, 0, 1e15);
  cartU = str(saved.u, 11);
  S.fav = new Set(
    arr(store.get('tsh_fav'))
      .filter((k): k is string => typeof k === 'string')
      .slice(0, 300),
  );
  favP = Object.fromEntries(Object.entries(obj(store.get('tsh_favp'))).map(([k, v]) => [k, !!v]));
  S.my = arr(store.get('tsh_myorders'))
    .filter((k): k is string => typeof k === 'string')
    .slice(0, 300);
  for (const v of arr(store.get('tsh_orders'))) {
    const o = cleanOrder(v);
    if (o) S.orders[o.id] = { ...o, local: true };
  }
  S.guest = !!store.get('zm_in');
  S.acct = localAccount();
  locate();
  goods();
  emit();
  void connect().catch((e: unknown) => {
    console.warn(e);
    failLive(e);
    lost();
  });
}
/** البضاعة: آخر نسخة محفوظة تنعرض فوراً، والخادم يرسل من جديد بس إذا تغيّر شي */
function goods(): void {
  let v = 0;
  const take = (r: Record<string, unknown>): void => {
    site(r.site, MEDIA, r.shops);
    v = num(r.v, 0, 1e15);
    has = true;
  };
  const old = obj(store.get('tsh_cat'));
  if (old.v && Array.isArray(old.shops)) take(old);
  poll(async () => {
    const r = await pull(v).catch((e: unknown) => {
      if (S.mode === 'wait') lost();
      throw e;
    });
    if (r.shops) {
      take(r);
      store.set('tsh_cat', r);
    }
    if (r.shops || S.mode !== 'on') {
      S.mode = 'on';
      emit();
    }
  }, 60_000);
}
async function connect(): Promise<void> {
  const { Live } = await import('./live');
  live = await Live.open();
  openLive(live);
  if (live.me) {
    S.acct = null;
    enter(live);
  }
  emit();
  const wait = (): boolean => S.quotes.some((q) => q.status === 'open');
  const open = (): boolean => S.my.some((i) => S.orders[i] && !S.orders[i].local && !['done', 'cancel'].includes(S.orders[i].status));
  let first = true;
  poll(async () => {
    if (asked() && (first || wait())) await loadQuotes();
    if (!first && !open()) return;
    first = false;
    await pullOrders();
    await loadNotes();
  }, 20_000);
}
