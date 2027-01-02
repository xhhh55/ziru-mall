import type { Metadata } from 'next';
import { Watch } from '~/ui/Watch';

export const metadata: Metadata = { title: 'المراقبة' };

export default function Page() {
  return <Watch />;
}
