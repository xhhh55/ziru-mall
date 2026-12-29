import type { Metadata } from 'next';
import { Quotes } from '~/ui/Quotes';

export const metadata: Metadata = { title: 'التسعيرات' };

export default function Page() {
  return <Quotes />;
}
