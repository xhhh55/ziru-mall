import type { Metadata } from 'next';
import { Coupons } from '~/ui/Coupons';

export const metadata: Metadata = { title: 'الكوبونات' };

export default function Page() {
  return <Coupons />;
}
