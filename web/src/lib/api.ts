// عنوان القاعدة والمفتاح العام. المفتاح عام بطبيعته: كل صلاحية يقررها الخادم بقواعد RLS، مو الواجهة
import { arr, obj } from './base';

export const API = 'https://svjczslsjgokhawqkjhj.supabase.co';
export const KEY = 'sb_publishable_Boc0Ed-9W26ZbnDQuU8PRg_UoNfZjV_';
export const MEDIA = `${API}/storage/v1/object/public/media/`;

/** البضاعة كلها بطلب واحد مباشر: يطلع أول ما تفتح الصفحة، وما ينتظر باقي الربط */
export async function pull(v: number): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}/rest/v1/rpc/catalog`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ v }) });
  if (!res.ok) throw new Error(`catalog ${res.status}`);
  const r = obj(await res.json());
  for (const s of arr(r.shops))
    for (const x of arr(obj(s).items).map(obj)) {
      if (x.ph) x.ph = MEDIA + String(x.ph);
      if (x.xp) x.xp = arr(x.xp).map((p) => MEDIA + String(p));
    }
  return r;
}
