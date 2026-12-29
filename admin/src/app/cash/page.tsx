import type { Metadata } from 'next';
import { Cash } from '~/ui/Rider';

export const metadata: Metadata = { title: 'العهدة' };

export default function Page() {
  return <Cash />;
}
