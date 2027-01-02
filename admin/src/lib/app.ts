'use client';
// حالة اللوحة: منو داخل، شنو صلاحيته، شكو ينتظر، وشنو تغيّر هسه
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type DependencyList } from 'react';
import { store } from '@/lib/base';
import { siteAll } from './data';
import { db, must, rpc, say } from './db';
import { device } from './guard';

export type Role = 'owner' | 'staff' | 'vendor' | 'driver';
export type Perm = 'orders' | 'catalog' | 'site' | 'support' | 'reports';
export const PERMS: Record<Perm, [string, string]> = {
  orders: ['الطلبات والتوصيل', 'يقبل ويلغي ويسلّم للسواق، ويشوف الزبائن'],
  catalog: ['المحلات والمنتجات', 'يفتح محل، يعدّل ويربط المنتجات'],
  site: ['واجهة الموقع', 'الإعلانات، أقسام الرئيسية، والصور'],
  support: ['الدعم والتقييمات', 'يرد على الرسائل ويخفي تقييم'],
  reports: ['التقارير', 'أرقام المبيعات لكل المول'],
};
export interface Me {
  role: Role;
  name: string;
  email: string;
  phone: string;
  perms: Perm[];
  shop?: { id: string; name: string; live: boolean };
  /** مشغّل الدخول بخطوتين */
  mfa: boolean;
  /** عدّادات: شكو ينتظر */
  n: Partial<Record<'new' | 'open' | 'late' | 'wait' | 'issue' | 'today' | 'sales' | 'low' | 'hidden' | 'products' | 'shops' | 'demo' | 'joins' | 'tickets' | 'todo' | 'out' | 'held' | 'quotes' | 'drill' | 'rets' | 'back' | 'sick', number>>;
}
export interface Note {
  id: number;
  kind: string;
  ref: string;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
}
export type Beat = 'orders' | 'quotes' | 'tickets' | 'products' | 'shops' | 'notes' | 'site';
interface State {
  /** wait: قبل ما نعرف. out: لازم يدخل. in: داخل. off: ماكو نت. none: حساب بلا صلاحية. step: ينتظر كود الخطوة الثانية. enroll: لازم يشغّلها */
  st: 'wait' | 'out' | 'in' | 'off' | 'none' | 'step' | 'enroll';
  me: Me | null;
  notes: Note[];
  /** ينزاد من يتغير جدوله، فكل صفحة تعيد قراءتها */
  v: Record<Beat, number>;
  toast: { id: number; t: string; bad?: boolean; undo?: () => void } | null;
}
const S0: State = { st: 'wait', me: null, notes: [], v: { orders: 0, quotes: 0, tickets: 0, products: 0, shops: 0, notes: 0, site: 0 }, toast: null };
let S = S0;
const subs = new Set<() => void>();
const set = (p: Partial<State>): void => {
  S = { ...S, ...p };
  for (const f of subs) f();
};
export const useApp = (): State =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => S,
    () => S0,
  );
export const useMe = (): Me => useApp().me!;
export const can = (me: Me, p: Perm): boolean => me.role === 'owner' || (me.role === 'staff' && me.perms.includes(p));

let tid = 0;
export const toast = (t: string, undo?: () => void): void => set({ toast: { id: ++tid, t, ...(undo ? { undo } : {}) } });
export const fail = (e: unknown): void => {
  set({ toast: { id: ++tid, t: say(e), bad: true } });
  doubt(e);
};
export const hush = (): void => set({ toast: null });

let bt: ReturnType<typeof setTimeout> | undefined;
/** شي تغيّر: الصفحة المفتوحة تتحدث، والعدّادات وياها */
export function beat(...k: Beat[]): void {
  const v = { ...S.v };
  for (const x of k) v[x]++;
  set({ v });
  clearTimeout(bt);
  bt = setTimeout(() => void desk().catch(() => undefined), 250);
}
async function desk(): Promise<void> {
  if (S.st !== 'in') return;
  const [me] = await Promise.all([who(), pull()]);
  if (me) set({ me });
}
/** الخادم يجاوب بالصلاحية، أو بشنو ناقص: خطوة ثانية، أو هذا الجهاز انطلع */
async function who(): Promise<Me | null> {
  const r = await rpc<Me | { gate: 'step' | 'enroll' | 'out' }>('desk', { dev: device() });
  if (!('gate' in r)) return r;
  if (r.gate === 'out') {
    const was = S.st === 'in';
    await db().auth.signOut({ scope: 'local' });
    if (was) set({ toast: { id: ++tid, t: say(new Error('out')), bad: true } });
  } else {
    deaf();
    set({ st: r.gate, me: null, notes: [] });
  }
  return null;
}
let asked = 0;
/** انرفض شي المفروض مسموح: يمكن الجهاز انطرد أو تغيّرت صلاحيته. نسأل مرة بدل ما ننتظر الدقيقة */
function doubt(e: unknown): void {
  const m = e && typeof e === 'object' && 'message' in e ? String(e.message) : '';
  if (S.st !== 'in' || !['denied', 'step', 'out', 'enroll'].includes(m) || Date.now() - asked < 5000) return;
  asked = Date.now();
  void desk().catch(() => undefined);
}
async function pull(): Promise<void> {
  const l = must(await db().from('notifications').select('id,kind,ref,title,body,read,created_at').order('id', { ascending: false }).limit(60)) as Note[];
  /* إشعارات الزبون نفس الجدول، بس حساب اللوحة ما عنده طلبات شراء */
  set({ notes: l });
}
export async function readAll(): Promise<void> {
  const l = S.notes.filter((n) => !n.read).map((n) => n.id);
  if (!l.length) return;
  set({ notes: S.notes.map((n) => ({ ...n, read: true })) });
  await db().from('notifications').update({ read: true }).in('id', l);
}

/* ---------- صوت الطلب الجديد ---------- */
let ac: AudioContext | null = null;
export const soundOn = (): boolean => store.get('zp_sound') !== 0;
export const setSound = (on: boolean): void => void store.set('zp_sound', on ? 1 : 0);
/** المتصفح ما يسمح بصوت قبل أول لمسة */
const wake = (): void => {
  ac ??= new AudioContext();
  void ac.resume();
};
export function ding(): void {
  if (!ac || !soundOn()) return;
  const t = ac.currentTime;
  for (const [i, f] of [880, 1174.7].entries()) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t + i * 0.16);
    g.gain.linearRampToValueAtTime(0.22, t + i * 0.16 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.16 + 0.5);
    o.connect(g).connect(ac.destination);
    o.start(t + i * 0.16);
    o.stop(t + i * 0.16 + 0.55);
  }
}

/* ---------- التشغيل ---------- */
let begun = false;
export function start(): void {
  if (begun) return;
  begun = true;
  addEventListener('pointerdown', wake, { once: true });
  db().auth.onAuthStateChange((e, s) => {
    if (e === 'SIGNED_OUT' || !s) {
      if (S.st !== 'out') {
        deaf();
        set({ st: 'out', me: null, notes: [] });
      }
    } else if ((e === 'INITIAL_SESSION' || e === 'SIGNED_IN') && S.st !== 'in') setTimeout(() => void enter(), 0);
  });
}
export async function enter(): Promise<void> {
  try {
    /* الأقسام المضافة لازم تنعرف قبل أول شاشة. إذا ما وصلت نكمل بالأصلية */
    const [me] = await Promise.all([who(), siteAll().catch(() => null)]);
    if (!me) return;
    set({ st: 'in', me });
    await pull();
    listen();
    /* الإشعار مربوط بالجلسة: جلسة جديدة على نفس الجهاز تاخذ اشتراكه */
    void import('./push').then((x) => x.pushKeep()).catch(() => undefined);
  } catch (e) {
    const m = e && typeof e === 'object' && 'message' in e ? String(e.message) : '';
    set({ st: m === 'denied' ? 'none' : 'off' });
  }
}
export const leave = async (): Promise<void> => {
  const { pushOff } = await import('./push');
  await pushOff().catch(() => undefined);
  await db().auth.signOut({ scope: 'local' });
  location.assign(process.env.NEXT_PUBLIC_PANEL + '/');
};
let live = false;
let wired = false;
const all = (): void => {
  if (!document.hidden && S.st === 'in') beat('orders', 'quotes', 'tickets', 'notes');
};
/** طلع من الحساب: البث يوگف، ويرجع من يدخل مرة ثانية بنفس الصفحة */
function deaf(): void {
  live = false;
  void db().removeAllChannels();
}
function listen(): void {
  if (live) return;
  live = true;
  const ch = db().channel('panel');
  const T: [string, Beat][] = [
    ['orders', 'orders'],
    ['tickets', 'tickets'],
    ['products', 'products'],
    ['shops', 'shops'],
    ['site', 'site'],
  ];
  for (const [table, k] of T) ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => (k === 'site' ? void siteAll().catch(() => null).then(() => beat(k)) : beat(k)));
  ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, ({ new: n }) => {
    const x = n as Note;
    /* جداول التسعيرات مقفولة عن البث، فالإشعار هو اللي يخبر */
    beat('notes', ...(x.kind === 'quote' ? (['quotes'] as const) : x.kind === 'drill' || x.kind === 'return' ? (['orders'] as const) : []));
    toast(x.title);
    if (['order', 'drive', 'ticket', 'cancel', 'quote', 'drill', 'return'].includes(x.kind)) ding();
  });
  /* أول ما يتصل البث، أو يرجع بعد انقطاع: اللي صار قبله ما يوصل، فنسأل عنه */
  ch.subscribe((st) => {
    if (st === 'SUBSCRIBED') all();
  });
  /* إذا انقطع البث: كل دقيقة، وأول ما يرجع للصفحة */
  if (wired) return;
  wired = true;
  setInterval(all, 60_000);
  addEventListener('visibilitychange', all);
  addEventListener('online', all);
}

/* ---------- قراءة ---------- */
export interface Load<T> {
  d: T | null;
  err: string;
  busy: boolean;
  again: () => void;
}
/** يقرا من القاعدة، ويخلي القديم معروض لحد ما يوصل الجديد. الجواب المتأخر ما يغطي على اللي بعده */
export function useLoad<T>(f: () => Promise<T>, deps: DependencyList): Load<T> {
  const [r, setR] = useState<{ d: T | null; err: string; busy: boolean }>({ d: null, err: '', busy: true });
  const [n, setN] = useState(0);
  const fn = useRef(f);
  fn.current = f;
  useEffect(() => {
    let live = true;
    setR((x) => ({ ...x, busy: true }));
    fn.current().then(
      (d) => live && setR({ d, err: '', busy: false }),
      (e: unknown) => {
        if (!live) return;
        setR((x) => ({ d: x.d, err: say(e), busy: false }));
        doubt(e);
      },
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  const again = useCallback(() => setN((x) => x + 1), []);
  return { ...r, again };
}
/** زر يشتغل مرة وحدة، والغلط يطلع بجملة */
export function useAct(): [boolean, (f: () => Promise<void>, done?: string) => Promise<boolean>] {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const run = useCallback(async (f: () => Promise<void>, done?: string) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try {
      await f();
      if (done) toast(done);
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);
  return [busy, run];
}
/** القيمة بعد ما يوگف عن الكتابة */
export function useLate<T>(v: T, ms = 280): T {
  const [x, setX] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setX(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return x;
}
