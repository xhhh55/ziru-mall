import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Only } from '@/ui/Only';
import { Atelier } from '@/ui/Atelier';

export const metadata: Metadata = { title: 'الأتيليه' };

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <Only>
        <Atelier />
      </Only>
    </Suspense>
  );
}
