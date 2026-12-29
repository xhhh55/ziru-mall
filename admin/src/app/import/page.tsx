import type { Metadata } from 'next';
import { Import } from '~/ui/Import';

export const metadata: Metadata = { title: 'البضاعة من إكسل' };

export default function Page() {
  return <Import />;
}
