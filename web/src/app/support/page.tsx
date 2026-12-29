import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Support } from '@/ui/Support';

export const metadata: Metadata = { title: 'الدعم', description: 'راسل إدارة ZIRU MALL عن طلبك، منتج، أو توصيل، وتابع الرد من نفس الصفحة.' };

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <Support />
    </Suspense>
  );
}
