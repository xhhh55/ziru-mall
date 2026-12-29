import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Only } from '@/ui/Only';
import { Me } from '@/ui/Account';

export const metadata: Metadata = { title: 'حسابي' };

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <Only>
        <Me />
      </Only>
    </Suspense>
  );
}
