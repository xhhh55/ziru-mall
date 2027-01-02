'use client';
import { useEffect } from 'react';
import { report } from '@/lib/oops';

export default function Broken({ error }: { error: Error }) {
  useEffect(() => report(error, 'page'), [error]);
  return (
    <div className="empty">
      <b>هالصفحة علّگت</b>
      <p>اللي انحفظ ما يروح. الخطأ انكتب بصفحة المراقبة.</p>
      <button type="button" className="btn y" onClick={() => location.reload()}>
        حدّث الصفحة
      </button>
    </div>
  );
}
