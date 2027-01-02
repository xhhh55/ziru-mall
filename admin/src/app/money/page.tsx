import type { Metadata } from 'next';
import { Accounts } from '~/ui/Accounts';

export const metadata: Metadata = { title: 'حسابات المحلات' };

export default function Page() {
  return <Accounts />;
}
