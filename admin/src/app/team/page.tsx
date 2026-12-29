import type { Metadata } from 'next';
import { Team } from '~/ui/More';

export const metadata: Metadata = { title: 'الفريق والسواق' };

export default function Page() {
  return <Team />;
}
