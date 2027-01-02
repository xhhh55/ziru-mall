import type { Metadata } from 'next';
import { News } from '~/ui/News';

export const metadata: Metadata = { title: 'إشعار للزبائن' };

export default function Page() {
  return <News />;
}
