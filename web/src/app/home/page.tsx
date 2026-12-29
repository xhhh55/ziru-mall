import type { Metadata } from 'next';
import { HomePage } from '@/ui/HomePage';

export const metadata: Metadata = { title: 'المول' };

export default function Home() {
  return <HomePage />;
}
