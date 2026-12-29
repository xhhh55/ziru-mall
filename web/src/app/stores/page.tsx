import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Stores } from '@/ui/StorePages';

const card = 'https://xhhh55.github.io/souq-hosh/img/f/card.jpg';
const about = 'شارع المحلات ببغداد: كاشي وأصباغ وإنارة وصحيات وأثاث، كل محل بواجهته وبضاعته وأسعاره.';
export const metadata: Metadata = {
  title: 'المحلات',
  description: about,
  openGraph: { type: 'website', title: 'شارع المحلات، ZIRU MALL', description: about, locale: 'ar_IQ', siteName: 'ZIRU MALL', images: [{ url: card, width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image', images: [card] },
};

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <Stores />
    </Suspense>
  );
}
