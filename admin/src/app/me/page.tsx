import type { Metadata } from 'next';
import { Mine } from '~/ui/More';

export const metadata: Metadata = { title: 'حسابي' };

export default function Page() {
  return <Mine />;
}
