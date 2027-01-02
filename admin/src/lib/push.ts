// إشعار الجهاز: يوصل حتى واللوحة مسدودة. على الآيفون يشتغل بس إذا اللوحة مضافة للشاشة الرئيسية
import { db, rpc } from './db';

const BASE = process.env.NEXT_PUBLIC_PANEL ?? '';
export type PushState = 'on' | 'off' | 'blocked' | 'home' | 'none';
const ios = (): boolean => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const app = (): boolean => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const reg = (): Promise<ServiceWorkerRegistration> => navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).then(() => navigator.serviceWorker.ready);

export async function pushState(): Promise<PushState> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return ios() && !app() ? 'home' : 'none';
  if (Notification.permission === 'denied') return 'blocked';
  const r = await navigator.serviceWorker.getRegistration(`${BASE}/`);
  return Notification.permission === 'granted' && (await r?.pushManager.getSubscription()) ? 'on' : 'off';
}
const bytes = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export async function pushOn(): Promise<PushState> {
  if ((await Notification.requestPermission()) !== 'granted') return pushState();
  const { data, error } = (await db().functions.invoke('push', { body: { do: 'key' } })) as { data: { key?: string } | null; error: unknown };
  if (error || !data?.key) throw error ?? new Error('server');
  const r = await reg();
  const old = await r.pushManager.getSubscription();
  await old?.unsubscribe();
  const s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(data.key) });
  await rpc('push_on', { s: s.toJSON() });
  return 'on';
}
/** جلسة جديدة والجهاز مشغّل الإشعار من قبل: يبقى شغّال */
export async function pushKeep(): Promise<void> {
  if ((await pushState()) !== 'on') return;
  const s = await (await navigator.serviceWorker.getRegistration(`${BASE}/`))?.pushManager.getSubscription();
  if (s) await rpc('push_on', { s: s.toJSON() });
}
export async function pushOff(): Promise<PushState> {
  if (!('serviceWorker' in navigator)) return 'none';
  const r = await navigator.serviceWorker.getRegistration(`${BASE}/`);
  const s = await r?.pushManager?.getSubscription();
  if (s) {
    await rpc('push_off', { e: s.endpoint });
    await s.unsubscribe();
  }
  return pushState();
}
