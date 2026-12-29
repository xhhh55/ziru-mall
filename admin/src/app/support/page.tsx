import type { Metadata } from 'next';
import { Support } from '~/ui/Support';

export const metadata: Metadata = { title: 'الدعم' };

export default function Page() {
  return <Support />;
}
