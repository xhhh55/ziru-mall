import type { Metadata } from 'next';
import { Reviews } from '~/ui/More';

export const metadata: Metadata = { title: 'التقييمات' };

export default function Page() {
  return <Reviews />;
}
