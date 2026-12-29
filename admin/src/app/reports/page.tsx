import type { Metadata } from 'next';
import { Reports } from '~/ui/Reports';

export const metadata: Metadata = { title: 'التقارير' };

export default function Page() {
  return <Reports />;
}
