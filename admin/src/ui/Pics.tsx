'use client';
// صور الموقع: أي صورة تتبدل من هنا، وترجع للأصلية بضغطة
import { useRef, useState } from 'react';
import { asset } from '@/lib/base';
import { BASE_GROUPS } from '@/lib/catalog';
import { SECTORS } from '@/lib/config';
import { useAct, useApp, useLoad } from '~/lib/app';
import { shops, siteAll } from '~/lib/data';
import { media, shrink, upload, wipe } from '~/lib/db';
import { ask, Btn, Head, Seg, Wait } from './kit';
import { siteSet } from './Ads';

type Tab = 'dept' | 'sector' | 'face';
interface Slot {
  k: string;
  n: string;
  src: string;
}
export const SECTOR_PIC: Record<string, string> = { home: 'img/rm/salon-w.webp', trade: 'img/rm/cafe-w.webp', serve: 'img/rm/barber-w.webp' };
const SAY: Record<Tab, string> = {
  dept: 'صورة كل قسم بالرئيسية وبالقائمة. القسم اللي ضفته إنت صورته من «الواجهة والتواصل». بالعرض 1600×1000 أو أكبر.',
  sector: 'صورة سكني وتجاري وخدمي. بالعرض 1600×1000 أو أكبر.',
  face: 'واجهة كل محل بالرئيسية وبصفحة المحلات. بالعرض 1200×900 أو أكبر.',
};
export function Pics() {
  const { v } = useApp();
  const [tab, setTab] = useState<Tab>('dept');
  const q = useLoad(async () => {
    const [c, s] = await Promise.all([siteAll(), shops()]);
    return { pics: c.pics, shops: s };
  }, [v.site, v.shops]);
  const [busy, run] = useAct();
  const [now, setNow] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const write = (k: string, p: string | null, t: string): void =>
    void run(async () => {
      /* نقرا من جديد حتى ما نمسح تغيير صار من جهاز ثاني */
      const { pics } = await siteAll();
      const was = pics[k];
      const n = { ...pics };
      if (p) n[k] = p;
      else delete n[k];
      await siteSet('pics', n);
      if (was) await wipe([was]);
      q.again();
    }, t);
  const take = (f: File): void => {
    const k = now;
    void run(async () => {
      const p = await upload('pics', await shrink(f, tab === 'face' ? 1400 : 1800, 0.82));
      const { pics } = await siteAll();
      await siteSet('pics', { ...pics, [k]: p });
      if (pics[k]) await wipe([pics[k]]);
      q.again();
    }, 'تبدلت الصورة');
  };
  return (
    <>
      <Head t="صور الموقع" say={SAY[tab]} />
      <Seg
        l={[
          ['dept', 'الأقسام'],
          ['sector', 'القطاعات'],
          ['face', 'واجهات المحلات'],
        ]}
        v={tab}
        set={setTab}
        label="أي صور"
      />
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) take(f);
        }}
      />
      <Wait q={q}>
        {(d) => {
          const l: Slot[] =
            tab === 'dept'
              ? BASE_GROUPS.map((g) => ({ k: `dept.${g.k}`, n: g.n, src: asset(`img/c/${g.k}-w.webp`) }))
              : tab === 'sector'
                ? SECTORS.map((s) => ({ k: `sector.${s.k}`, n: s.n, src: asset(SECTOR_PIC[s.k]!) }))
                : d.shops.map((s) => ({ k: `face.${s.id}`, n: s.name, src: asset(`img/f/${/^s\d+$/.test(s.id) ? s.id : 'new'}.webp`) }));
          return (
            <ul className="slots" aria-busy={busy || undefined}>
              {l.map((x) => {
                const own = d.pics[x.k];
                return (
                  <li key={x.k}>
                    <img src={own ? media(own) : x.src} alt="" loading="lazy" width={480} height={300} />
                    <b>{x.n}</b>
                    <div className="row">
                      <Btn
                        className="sm ghost"
                        i="cam"
                        busy={busy && now === x.k}
                        onClick={() => {
                          setNow(x.k);
                          ref.current!.click();
                        }}
                      >
                        بدّلها
                      </Btn>
                      {own ? (
                        <button type="button" className="tx" disabled={busy} onClick={async () => { if (await ask({ t: `ترجع صورة ${x.n} الأصلية؟`, yes: 'رجّعها' })) write(x.k, null, 'رجعت الصورة الأصلية'); }}>
                          رجّع الأصلية
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          );
        }}
      </Wait>
    </>
  );
}
