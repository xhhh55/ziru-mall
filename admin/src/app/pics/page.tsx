import type { Metadata } from 'next';
import { Pics } from '~/ui/Pics';

export const metadata: Metadata = { title: 'صور الموقع' };

export default function Page() {
  return <Pics />;
}
