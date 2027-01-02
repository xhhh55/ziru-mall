'use client';
// الإطار نفسه خرب: صفحة بلا ستايل الموقع، فستايلها وياها
import { useEffect } from 'react';
import { report } from '@/lib/oops';

export default function Down({ error }: { error: Error }) {
  useEffect(() => report(error, 'shell'), [error]);
  return (
    <html lang="ar" dir="rtl">
      <body style={{ margin: 0, minHeight: '100dvh', display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 16, padding: 24, font: '18px/1.6 system-ui, sans-serif', color: '#111827', background: '#fff', textAlign: 'center' }}>
        <title>لوحة ZIRU MALL</title>
        <h1 style={{ margin: 0, fontSize: 28 }}>اللوحة علّگت</h1>
        <p style={{ margin: 0 }}>حدّث الصفحة. اللي انحفظ ما يروح.</p>
        <button type="button" onClick={() => location.reload()} style={{ border: 0, borderRadius: 999, background: '#ffe600', color: '#111827', font: 'inherit', fontWeight: 600, padding: '12px 28px', cursor: 'pointer' }}>
          حدّث الصفحة
        </button>
      </body>
    </html>
  );
}
