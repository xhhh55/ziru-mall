'use client';
// صفحة خربت: الزبون يشوف زر يرجّعها، والخطأ يوصل لصفحة المراقبة
import { useEffect } from 'react';
import { asset } from '@/lib/base';
import { report } from '@/lib/oops';
import { Mark } from '@/ui/Logo';

export default function Broken({ error }: { error: Error }) {
  useEffect(() => report(error, 'page'), [error]);
  return (
    <section className="empty">
      <Mark />
      <h1>هالصفحة علّگت</h1>
      <p>سلتك وطلباتك محفوظة. حدّثها، وإذا بقت ارجع للرئيسية.</p>
      <button type="button" className="btn y" onClick={() => location.reload()}>
        حدّث الصفحة
      </button>
      <a className="btn" href={asset('home/')}>
        الرئيسية
      </a>
    </section>
  );
}
