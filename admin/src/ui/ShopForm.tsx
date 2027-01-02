'use client';
// بيانات المحل: نفس الخانات للإدارة ولصاحب المحل
import { useEffect, useState } from 'react';
import { digits } from '@/lib/base';
import { useAct } from '~/lib/app';
import { ETA, type ShopRow } from '~/lib/data';
import { Oops, rpc } from '~/lib/db';
import { Btn, Field, Num } from './kit';
import { packZones, zoneRows, Zones, type ZoneRow } from './Zones';

export interface ShopVals {
  name: string;
  area: string;
  phone: string;
  hours: string;
  fee: number;
  min: number;
  eta: number | null;
  zones: ZoneRow[];
}
export const shopVals = (s?: Partial<ShopRow>): ShopVals => ({ name: s?.name ?? '', area: s?.area ?? '', phone: s?.phone ?? '', hours: s?.hours ?? '', fee: s?.fee ?? 0, min: s?.min ?? 0, eta: s?.eta ?? null, zones: zoneRows(s?.zones) });
/** مثل ما تنتظره القاعدة */
export const packShop = (v: ShopVals): Record<string, unknown> => ({ ...v, phone: digits(v.phone), zones: packZones(v.zones) });
export function checkShop(v: ShopVals): void {
  if (v.name.trim().length < 2) throw new Oops('اكتب اسم المحل');
  const t = digits(v.phone);
  if (t && (t.length < 7 || t.length > 14)) throw new Oops('رقم المحل ناقص');
}
export function ShopFields({ v, set }: { v: ShopVals; set: (v: ShopVals) => void }) {
  const up = (x: Partial<ShopVals>): void => set({ ...v, ...x });
  return (
    <>
      <Field t="اسم المحل">
        <input value={v.name} maxLength={50} required onChange={(e) => up({ name: e.target.value })} />
      </Field>
      <div className="two">
        <Field t="المنطقة">
          <input value={v.area} maxLength={40} placeholder="زيونة" onChange={(e) => up({ area: e.target.value })} />
        </Field>
        <Field t="الموبايل">
          <input type="tel" dir="ltr" value={v.phone} maxLength={24} onChange={(e) => up({ phone: e.target.value })} />
        </Field>
      </div>
      <Field t="الدوام">
        <input value={v.hours} maxLength={30} placeholder="9 ص إلى 9 م" onChange={(e) => up({ hours: e.target.value })} />
      </Field>
      <div className="two">
        <Field t={v.zones.length ? 'الأجرة العادية' : 'أجرة التوصيل'}>
          <Num v={v.fee} set={(n) => up({ fee: n ?? 0 })} unit="د.ع" />
        </Field>
        <Field t="أقل طلب">
          <Num v={v.min} set={(n) => up({ min: n ?? 0 })} unit="د.ع" />
        </Field>
      </div>
      <Field t="يوصّل خلال">
        <select value={v.eta ?? ''} onChange={(e) => up({ eta: e.target.value === '' ? null : Number(e.target.value) })}>
          <option value="">ما محدد</option>
          {ETA.map((t, i) => (
            <option key={i} value={i}>
              {t}
            </option>
          ))}
        </select>
      </Field>
      <Zones l={v.zones} set={(zones) => up({ zones })} fee={v.fee} />
    </>
  );
}
export function ShopEdit({ s, saved }: { s: ShopRow; saved: () => void }) {
  const [v, setV] = useState(() => shopVals(s));
  const [busy, run] = useAct();
  const first = JSON.stringify(shopVals(s));
  useEffect(() => setV(shopVals(s)), [s]);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          checkShop(v);
          await rpc('edit_shop', { sid: s.id, s: packShop(v) });
          saved();
        }, 'انحفظت بيانات المحل');
      }}
    >
      <ShopFields v={v} set={setV} />
      <Btn type="submit" y busy={busy} disabled={JSON.stringify(v) === first}>
        احفظ
      </Btn>
    </form>
  );
}
