import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Store } from '@/ui/StorePages';

export const metadata: Metadata = { title: 'المحل' };

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <Store />
    </Suspense>
  );
}
