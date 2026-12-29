import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Only } from '@/ui/Only';
import { Checkout } from '@/ui/Checkout';

export const metadata: Metadata = { title: 'إتمام الطلب' };

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <Only>
        <Checkout />
      </Only>
    </Suspense>
  );
}
