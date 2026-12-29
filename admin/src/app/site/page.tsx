import type { Metadata } from 'next';
import { SitePage } from '~/ui/Site';

export const metadata: Metadata = { title: 'الواجهة والتواصل' };

export default function Page() {
  return <SitePage />;
}
