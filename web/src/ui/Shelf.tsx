'use client';
// رف بضاعة ينسحب: العروض، واللي شافه الزبون قبل
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { still, store } from '@/lib/base';
import { uniq } from '@/lib/catalog';
import { useMall } from '@/lib/engine';
import { cut } from '@/lib/trust';
import type { Offer } from '@/lib/types';
import { Card } from './bits';
import { Icon } from './Icon';

export function Shelf({ id, title, l, children }: { id: string; title: ReactNode; l: Offer[]; children?: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const move = (d: number): void => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.8, behavior: still() ? 'instant' : 'smooth' });
  return (
    <section className="shelfs" aria-labelledby={id}>
      <header className="hd">
        <h2 id={id}>{title}</h2>
        <div className="arr">
          {children}
          {l.length > 4 ? (
            <>
              <button type="button" aria-label="قبل" onClick={() => move(1)}>
                <Icon n="next" />
              </button>
              <button type="button" className="flip" aria-label="بعد" onClick={() => move(-1)}>
                <Icon n="next" />
              </button>
            </>
          ) : null}
        </div>
      </header>
      <div className="shelf" ref={row}>
        {l.map((x) => (
          <Card key={x.id} x={x} />
        ))}
      </div>
    </section>
  );
}

/** العروض: المواد اللي نزل سعرها، الأكثر نزول أول */
export function Deals({ t }: { t?: string }) {
  const { cat } = useMall();
  const l = useMemo(
    () =>
      uniq(
        cat,
        cat.items.filter((x) => cut(x) >= 5 && x.st !== 0),
      )
        .sort((a, b) => cut(b) - cut(a))
        .slice(0, 14),
    [cat],
  );
  return l.length < 4 ? null : (
    <Shelf id="of" title={t || 'العروض'} l={l}>
      <Link className="btn k" href="/market/?off=1">
        كل العروض
      </Link>
    </Shelf>
  );
}

const KEY = 'zm_seen';
const read = (): string[] => {
  const v = store.get(KEY);
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 12) : [];
};
/** تنحفظ بجهاز الزبون بس، وما تنرسل لأي مكان */
export const note = (id: string): void => void store.set(KEY, [id, ...read().filter((x) => x !== id)].slice(0, 12));

/** اللي شافه الزبون قبل شوية، حتى يرجعله بضغطة */
export function Seen({ skip }: { skip?: string }) {
  const { cat } = useMall();
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => setIds(read()), [skip]);
  const l = ids.filter((i) => i !== skip).flatMap((i) => cat.byId.get(i) ?? []);
  return l.length < 2 ? null : (
    <Shelf id="sn" title="شفتها قبل شوية" l={l}>
      <button
        type="button"
        className="btn k"
        onClick={() => {
          store.del(KEY);
          setIds([]);
        }}
      >
        امسحها
      </button>
    </Shelf>
  );
}
