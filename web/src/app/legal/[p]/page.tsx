import type { Metadata } from 'next';
import { LAWS, type LawKey } from '@/lib/legal';
import { Legal } from '@/ui/Legal';

type P = { params: Promise<{ p: LawKey }> };
export const dynamicParams = false;
export const generateStaticParams = (): { p: LawKey }[] => LAWS.map(([p]) => ({ p }));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { p } = await params;
  const [, title, description] = LAWS.find(([k]) => k === p)!;
  return { title, description };
}
export default async function Page({ params }: P) {
  return <Legal k={(await params).p} />;
}
