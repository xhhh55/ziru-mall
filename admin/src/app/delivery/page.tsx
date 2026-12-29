import type { Metadata } from 'next';
import { Delivery } from '~/ui/Delivery';

export const metadata: Metadata = { title: 'التوصيل' };

export default function Page() {
  return <Delivery />;
}
