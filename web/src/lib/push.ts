// تنبيه الزبون على جهازه من يوصل عرض أو يتغير طلبه. على الآيفون يشتغل بس إذا المول مضاف للشاشة الرئيسية
import { store } from './base';
import { asset } from './base';
import { pushKey, pushMe, pushStop } from './engine';

export type PushState = 'on' | 'off' | 'blocked' | 'home' | 'none';
export const ios = (): boolean => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const installed = (): boolean => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const mine = (): Promise<ServiceWorkerRegistration | undefined> => navigator.serviceWorker.getRegistration(asset(''));

export async function pushState(): Promise<PushState> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return ios() && !installed() ? 'home' : 'none';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && (await (await mine())?.pushManager.getSubscription()) ? 'on' : 'off';
}
const bytes = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
/** news: يريد إشعار العروض وياها. null ما يلمس اختياره القديم */
export async function pushOn(news: boolean | null = null): Promise<PushState> {
  if ((await Notification.requestPermission()) !== 'granted') return pushState();
  await navigator.serviceWorker.register(asset('sw.js'), { scope: asset('') });
  const r = await navigator.serviceWorker.ready;
  await (await r.pushManager.getSubscription())?.unsubscribe();
  const s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(await pushKey()) });
  await pushMe(s.toJSON(), news ?? wantsNews());
  return 'on';
}
/* العروض اختيار وحده: تنبيه الطلبات يشتغل بلاها، وهي ما تشتغل إلا إذا طلبها */
export const wantsNews = (): boolean => store.get('zm_news') === 1;
export async function newsSet(on: boolean): Promise<PushState> {
  const s = Notification.permission === 'granted' ? await (await mine())?.pushManager.getSubscription() : null;
  if (s) await pushMe(s.toJSON(), on);
  else if (on && (await pushOn(true)) !== 'on') return pushState();
  if (on) store.set('zm_news', 1);
  else store.del('zm_news');
  return pushState();
}
export async function pushOff(): Promise<PushState> {
  const s = await (await mine())?.pushManager.getSubscription();
  if (s) {
    await pushStop(s.endpoint);
    await s.unsubscribe();
  }
  store.del('zm_news');
  return pushState();
}

/* ---------- المول على شاشة الموبايل ---------- */
interface Ask extends Event {
  prompt: () => Promise<{ outcome: string }>;
}
let ask: Ask | null = null;
const subs = new Set<() => void>();
/** المتصفح يخبرنا إنه يگدر ينزّله. نحتفظ بالخبر لحد ما الزبون يضغط */
export function watchInstall(): void {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    ask = e as Ask;
    subs.forEach((f) => f());
  });
  addEventListener('appinstalled', () => {
    ask = null;
    subs.forEach((f) => f());
  });
}
export const onInstall = (f: () => void): (() => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const canInstall = (): boolean => !!ask;
export async function install(): Promise<void> {
  const a = ask;
  ask = null;
  await a?.prompt();
  subs.forEach((f) => f());
}
