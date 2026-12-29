import type { Metadata } from 'next';
import { AdsPage } from '~/ui/Ads';

export const metadata: Metadata = { title: 'الإعلانات' };

export default function Page() {
  return <AdsPage />;
}
