'use client';
import { useMe } from '~/lib/app';
import { Today } from './Home';
import { Rides } from './Rider';

/** أول صفحة حسب الدور */
export const Root = () => (useMe().role === 'driver' ? <Rides /> : <Today />);
