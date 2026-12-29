import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Only } from '@/ui/Only';
import { Orders } from '@/ui/Orders';

export const metadata: Metadata = { title: 'طلباتي' };

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <Only>
        <Orders />
      </Only>
    </Suspense>
  );
}
