import type { Metadata } from 'next';
import { RulesPage } from '~/ui/Rules';

export const metadata: Metadata = { title: 'الشروط والنصوص' };

export default function Page() {
  return <RulesPage />;
}
