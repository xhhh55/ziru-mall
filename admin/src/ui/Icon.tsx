import more from '~/data/icons.json';
import paths from '@/data/icons.json';

const ALL = { ...paths, ...more };
export type IconName = keyof typeof ALL;
export const Icon = ({ n }: { n: IconName }) => (
  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
    <path fillRule="evenodd" d={ALL[n]} />
  </svg>
);
