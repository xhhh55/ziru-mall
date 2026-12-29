import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Market } from '@/ui/Market';

export const metadata: Metadata = { title: 'السوق' };

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <Market />
    </Suspense>
  );
}
