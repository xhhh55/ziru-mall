'use client';
import type { Dispatch, SetStateAction } from 'react';
import { toast } from '@/lib/engine';
import { shrink } from '@/lib/photo';
import { Icon } from './Icon';

/** صور يرفعها الزبون: تتخفف على جهازه، وتنشال بضغطة */
export function Photos({ pics, set, max }: { pics: string[]; set: Dispatch<SetStateAction<string[]>>; max: number }) {
  return (
    <div className="shots add">
      {pics.map((p, i) => (
        <span key={i}>
          <img src={p} alt={`صورة ${i + 1}`} />
          <button type="button" className="x" aria-label={`شيل الصورة ${i + 1}`} onClick={() => set(pics.filter((_, j) => j !== i))}>
            <Icon n="x" />
          </button>
        </span>
      ))}
      {pics.length < max ? (
        <label>
          <Icon n="cam" />
          صوّر أو اختار
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => {
              const l = [...(e.target.files ?? [])].slice(0, max - pics.length);
              e.target.value = '';
              void Promise.allSettled(l.map(shrink)).then((r) => {
                const ok = r.flatMap((x) => (x.status === 'fulfilled' ? [x.value] : []));
                set((v) => [...v, ...ok].slice(0, max));
                if (ok.length < l.length) toast('صورة ما انقرت. جرّب JPG أو PNG');
              });
            }}
          />
        </label>
      ) : null}
    </div>
  );
}
