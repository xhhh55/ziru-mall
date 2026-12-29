import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Product } from '@/ui/Product';

export const metadata: Metadata = { title: 'المنتج' };

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <Product />
    </Suspense>
  );
}
