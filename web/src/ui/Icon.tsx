import paths from '@/data/icons.json';
import pict from '@/data/pict.json';

export type IconName = keyof typeof paths;
export const Icon = ({ n }: { n: IconName }) => (
  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
    <path fillRule="evenodd" d={paths[n]} />
  </svg>
);

/** لافتات المول: رسمة خاصة لكل طابق ولكل خدمة */
export type PictName = keyof typeof pict;
export const Pict = ({ n }: { n: string }) => (
  <svg className="pt" viewBox="0 0 32 32" aria-hidden="true">
    <path fillRule="evenodd" d={pict[n as PictName]} />
  </svg>
);
