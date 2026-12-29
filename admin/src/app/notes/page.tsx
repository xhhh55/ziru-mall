import type { Metadata } from 'next';
import { Notes } from '~/ui/More';

export const metadata: Metadata = { title: 'الإشعارات' };

export default function Page() {
  return <Notes />;
}
