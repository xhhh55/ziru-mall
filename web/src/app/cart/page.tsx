import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Only } from '@/ui/Only';
import { Cart } from '@/ui/Cart';

export const metadata: Metadata = { title: 'السلة' };

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <Only>
        <Cart />
      </Only>
    </Suspense>
  );
}
