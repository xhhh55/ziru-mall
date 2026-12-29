import Link from 'next/link';
import { Mark } from '@/ui/Logo';

export default function NotFound() {
  return (
    <section className="empty">
      <Mark />
      <h1>هذا الباب ما يودّي لمكان</h1>
      <p>الرابط قديم أو ناقص.</p>
      <Link className="btn y" href="/home/">
        ارجع للمول
      </Link>
    </section>
  );
}
