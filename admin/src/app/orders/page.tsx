import type { Metadata } from 'next';
import { Orders } from '~/ui/Orders';

export const metadata: Metadata = { title: 'الطلبات' };

export default function Page() {
  return <Orders />;
}
