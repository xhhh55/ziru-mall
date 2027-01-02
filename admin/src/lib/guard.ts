// الخطوة الثانية: كود 6 أرقام من تطبيق الرموز. الخادم هو اللي يفرضه، وهنا بس الشاشة
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { API, KEY } from '@/lib/api';
import { latin, store } from '@/lib/base';
import { accounts, db, Oops, rpc } from './db';

/** رقم عشوائي لهذا المتصفح: حتى التنبيه «جهاز جديد» ما يطلع لجهازك المعروف كل ما تدخل */
export function device(): string {
  const v = store.get('zp_dev');
  if (typeof v === 'string' && /^[0-9a-f]{32}$/.test(v)) return v;
  const n = crypto.randomUUID().replace(/-/g, '');
  store.set('zp_dev', n);
  return n;
}
export const digits = (s: string): string => latin(s).replace(/\D/g, '').slice(0, 6);

interface Err {
  code?: string;
  status?: number;
}
const why = (e: Err): Error => {
  if (e.code === 'mfa_verification_failed' || e.code === 'mfa_challenge_expired') return new Oops('الكود مو صحيح أو خلص وقته. اكتب اللي طالع هسه بالتطبيق');
  if (e.status === 429) return new Error('many');
  if (e.code === 'session_not_found' || e.code === 'insufficient_aal') return new Error('out');
  return e as Error;
};
const factor = async (): Promise<string> => {
  const { data, error } = await db().auth.mfa.listFactors();
  if (error) throw why(error);
  const f = data.totp[0];
  if (!f) throw new Error('nomfa');
  return f.id;
};
const verify = async (factorId: string, code: string): Promise<void> => {
  const { error } = await db().auth.mfa.challengeAndVerify({ factorId, code });
  if (error) throw why(error);
};
/** الكود بعد كلمة السر */
export const step = async (code: string): Promise<void> => verify(await factor(), code);
/** رمز احتياط: يفتح الحساب ويطفي الخطوة الثانية، فصاحبه يشغّلها على موبايله الجديد */
export const spare = async (code: string): Promise<void> => void (await accounts({ do: 'spare', code }));

export interface Fresh {
  id: string;
  uri: string;
  secret: string;
}
/** يبدي التفعيل. التفعيل اللي ما كمل قبل ينمسح، لأن مفتاحه ما انحفظ عند أحد */
export async function begin(): Promise<Fresh> {
  const { data: l, error: e1 } = await db().auth.mfa.listFactors();
  if (e1) throw why(e1);
  for (const f of l.all) if (f.status !== 'verified') await db().auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await db().auth.mfa.enroll({ factorType: 'totp', friendlyName: `ziru-${Date.now()}`, issuer: 'ZIRU MALL' });
  if (error) throw why(error);
  return { id: data.id, uri: data.totp.uri, secret: data.totp.secret };
}
/** يأكد أول كود، ويرجع رموز الاحتياط */
export async function finish(id: string, code: string): Promise<string[]> {
  await verify(id, code);
  return rpc<string[]>('spare_make');
}
/** يطفيها. الكود مطلوب حتى واحد لقى اللوحة مفتوحة ما يطفيها */
export async function off(code: string): Promise<void> {
  const id = await factor();
  await verify(id, code);
  const { error } = await db().auth.mfa.unenroll({ factorId: id });
  if (error) throw why(error);
  await db().auth.refreshSession();
}
export async function more(code: string): Promise<string[]> {
  await step(code);
  return rpc<string[]>('spare_make');
}
/** يتأكد من كلمة السر الحالية بجلسة ثانية مؤقتة، حتى جلستك بخطوتين تبقى مثل ما هي */
let once: SupabaseClient | null = null;
export async function same(email: string, password: string): Promise<boolean> {
  const c = (once ??= createClient(API, KEY, { auth: { storageKey: 'ziru-once', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }));
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status === 429) throw new Error('many');
    if (error.status && error.status < 500) return false;
    throw error;
  }
  await c.auth.signOut({ scope: 'local' });
  return true;
}

export interface Device {
  id: string;
  name: string;
  ip: string | null;
  at: number;
  seen: number;
  me: boolean;
  half: boolean;
}
export interface Guard {
  mfa: boolean;
  since: number | null;
  spares: number;
  devices: Device[];
  /** صاحب السوق: ملزّمة على الموظفين؟ ومنو بعده ما شغّلها */
  must?: boolean;
  bare?: string[];
}
export const guard = (): Promise<Guard> => rpc<Guard>('guard');
