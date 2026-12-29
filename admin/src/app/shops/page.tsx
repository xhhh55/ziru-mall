import type { Metadata } from 'next';
import { Shops } from '~/ui/Shops';

export const metadata: Metadata = { title: 'المحلات' };

export default function Page() {
  return <Shops />;
}
