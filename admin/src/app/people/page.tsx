import type { Metadata } from 'next';
import { People } from '~/ui/More';

export const metadata: Metadata = { title: 'الزبائن' };

export default function Page() {
  return <People />;
}
