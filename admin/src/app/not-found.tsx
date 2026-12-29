import Link from 'next/link';

export default function Missing() {
  return (
    <div className="empty">
      <b>هاي الصفحة ما موجودة</b>
      <Link className="btn" href="/">
        ارجع لليوم
      </Link>
    </div>
  );
}
