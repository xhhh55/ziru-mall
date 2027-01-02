import type { Metadata } from 'next';
import { Returns } from '~/ui/Returns';

export const metadata: Metadata = { title: 'المرتجعات' };

export default function Page() {
  return <Returns />;
}
