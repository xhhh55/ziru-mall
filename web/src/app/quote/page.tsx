import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Only } from '@/ui/Only';
import { QuotePage } from '@/ui/Quote';

export const metadata: Metadata = { title: 'اطلب تسعيرة', description: 'اكتب مشروعك مرة وحدة، والمحلات ترسلك أسعارها، وتختار لكل مادة محلها.' };

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <Only>
        <QuotePage />
      </Only>
    </Suspense>
  );
}
