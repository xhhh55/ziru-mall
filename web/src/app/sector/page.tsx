import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SectorPage } from '@/ui/Sector';

export const metadata: Metadata = {
  title: 'سكني، تجاري، خدمي',
  description: 'قائمة تجهيز لكل مكان، محسوبة على مساحتك بأسعار محلات بغداد: بيت، كافيه، مطعم، محل، مكتب، صالون، نادي، عيادة، روضة، وفندق.',
};

export default function Page() {
  return (
    <Suspense fallback={<p className="load">يفتح…</p>}>
      <SectorPage />
    </Suspense>
  );
}
