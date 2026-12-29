import type { Metadata } from 'next';
import { Log } from '~/ui/More';

export const metadata: Metadata = { title: 'السجل' };

export default function Page() {
  return <Log />;
}
