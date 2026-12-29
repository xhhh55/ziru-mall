'use client';
// الرئيسية: أقسامها وترتيبها وعناوينها من لوحة التحكم
import { Fragment, type ReactNode } from 'react';
import type { SectionKey } from '@/lib/config';
import { useMall } from '@/lib/engine';
import { Ads } from './Ads';
import { Depts, Wall } from './Depts';
import { Film } from './Film';
import { Rooms } from './Room';
import { Sectors } from './Sector';
import { Services } from './Services';
import { Deals, Seen } from './Shelf';
import { Show } from './Show';
import { Street } from './Stores';

const PART: Record<SectionKey, (t: string) => ReactNode> = {
  ads: () => <Ads />,
  stores: (t) => <Street t={t} />,
  sectors: (t) => <Sectors t={t} />,
  show: () => <Show />,
  deals: (t) => <Deals t={t} />,
  seen: () => <Seen />,
  depts: () => <Depts />,
  rooms: (t) => <Rooms head title={t} />,
  film: () => <Film />,
  wall: (t) => <Wall t={t} />,
  calc: (t) => <Services t={t} />,
};
export function HomePage() {
  const { cfg } = useMall();
  return (
    <>
      <h1 className="vh">ZIRU MALL</h1>
      {cfg.home
        .filter((s) => s.on)
        .map((s) => (
          <Fragment key={s.k}>{PART[s.k](s.t)}</Fragment>
        ))}
    </>
  );
}
