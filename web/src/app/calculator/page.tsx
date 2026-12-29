import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Only } from '@/ui/Only';
import { Calculator } from '@/ui/Calculator';

export const metadata: Metadata = { title: 'حاسبة التشطيب' };

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <Only>
        <Calculator />
      </Only>
    </Suspense>
  );
}
