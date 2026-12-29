import logo from '@/data/logo.json';

/** علامة زيرو: نفس مسارات ملف الهوية */
export const Mark = ({ className }: { className?: string }) => (
  <svg className={className ?? 'mark'} viewBox={`0 0 ${logo.mw} 100`} aria-hidden="true">
    {logo.mark.map((d) => (
      <path key={d.slice(0, 24)} d={d} />
    ))}
  </svg>
);
export const Word = () => (
  <svg className="word" viewBox={`0 0 ${logo.ww} ${logo.wh}`} role="img" aria-label="ZIRU MALL">
    {logo.word.map((d, i) => (
      <path key={i} d={d} />
    ))}
  </svg>
);
