'use client';
// التنبيه على موبايل الزبون، والمول على شاشته
import { useEffect, useState, useSyncExternalStore } from 'react';
import { toast } from '@/lib/engine';
import { canInstall, install, installed, ios, onInstall, pushOff, pushOn, pushState, type PushState } from '@/lib/push';
import { Sheet } from './bits';
import { Icon } from './Icon';

export function Ping({ t }: { t: string }) {
  const [st, setSt] = useState<PushState>('none');
  const [busy, setBusy] = useState(false);
  useEffect(() => void pushState().then(setSt, () => undefined), []);
  const go = (f: () => Promise<PushState>): void => {
    setBusy(true);
    f()
      .then(setSt)
      .catch((e: unknown) => {
        console.warn(e);
        toast('ما اشتغل التنبيه. جرّب مرة ثانية');
      })
      .finally(() => setBusy(false));
  };
  if (st === 'none') return null;
  return (
    <div className="ping">
      <Icon n="bell" />
      {st === 'on' ? (
        <>
          <p>التنبيه شغّال على هذا الجهاز.</p>
          <button type="button" className="lnk" disabled={busy} onClick={() => go(pushOff)}>
            وقّفه
          </button>
        </>
      ) : st === 'off' ? (
        <>
          <p>{t}</p>
          <button type="button" className="btn k" disabled={busy} onClick={() => go(pushOn)}>
            نبّهني
          </button>
        </>
      ) : st === 'blocked' ? (
        <p>المتصفح مانع إشعارات المول. فكّها من إعدادات الموقع بالمتصفح.</p>
      ) : (
        <p>{t} على الآيفون لازم أول تضيف المول لشاشتك: زر المشاركة، وبعده «إضافة إلى الشاشة الرئيسية»، وافتحه من هناك.</p>
      )}
    </div>
  );
}

/** زر ينزّل المول مثل أي تطبيق. يختفي إذا نازل قبل أو المتصفح ما يدعمه */
export function Install({ className, done }: { className?: string; done?: () => void }) {
  const can = useSyncExternalStore(onInstall, canInstall, () => false);
  const [how, setHow] = useState(false);
  const [ip, setIp] = useState(false);
  useEffect(() => setIp(ios() && !installed()), []);
  if (!can && !ip) return null;
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          if (ip) return setHow(true);
          void install();
          done?.();
        }}
      >
        ضيف المول لشاشتك
      </button>
      {how ? (
        <Sheet title="المول على شاشتك" close={() => setHow(false)}>
          <ol className="hows">
            <li>افتح هذي الصفحة بمتصفح سفاري.</li>
            <li>اضغط زر المشاركة، المربع اللي بيه سهم لفوگ.</li>
            <li>اختار «إضافة إلى الشاشة الرئيسية».</li>
          </ol>
          <p className="note">يفتح بشاشة كاملة، ويوصلك تنبيه من يتغير طلبك.</p>
        </Sheet>
      ) : null}
    </>
  );
}
