import type { Metadata } from 'next';
import { MyShop } from '~/ui/MyShop';

export const metadata: Metadata = { title: 'معلومات المحل' };

export default function Page() {
  return <MyShop />;
}
