'use client';
// اختيار صورة: من الموبايل، أو من مكتبة المول. ترتفع بعد ما تنصغر
import { useMemo, useRef, useState } from 'react';
import { norm } from '@/lib/find';
import { plain } from '@/lib/catalog';
import { useAct } from '~/lib/app';
import { DEPT, LIB } from '~/lib/data';
import { media, shrink, upload } from '~/lib/db';
import { Btn, Seek, Sheet } from './kit';
import { Icon } from './Icon';

export const picUrl = (x: { img?: string | null; photo?: string | null }): string => (x.photo ? media(x.photo) : plain({ im: x.img ?? null }, true));
export const Thumb = ({ x, big }: { x: { img?: string | null; photo?: string | null }; big?: boolean }) =>
  !x.img && !x.photo ? (
    <span className="th nil">
      <Icon n="cam" />
    </span>
  ) : (
    <img className={big ? 'th big' : 'th'} src={picUrl(x)} alt="" loading="lazy" decoding="async" width={big ? 200 : 56} height={big ? 200 : 56} />
  );

/** يرفع صورة وحدة أو أكثر لمجلد محل */
export function useUpload(dir: string, max = 1400): { busy: boolean; pick: (multi: boolean, done: (paths: string[]) => void, to?: string) => void; input: React.ReactNode } {
  const ref = useRef<HTMLInputElement>(null);
  const cb = useRef<(p: string[]) => void>(() => undefined);
  const where = useRef(dir);
  const [busy, run] = useAct();
  return {
    busy,
    pick: (multi, done, to) => {
      where.current = to ?? dir;
      cb.current = done;
      ref.current!.multiple = multi;
      ref.current!.click();
    },
    input: (
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const l = [...(e.target.files ?? [])].slice(0, 6);
          e.target.value = '';
          if (l.length)
            void run(async () => {
              const out: string[] = [];
              for (const f of l) out.push(await upload(where.current, await shrink(f, max)));
              cb.current(out);
            });
        }}
      />
    ),
  };
}
export function Library({ onClose, pick }: { onClose: () => void; pick: (im: string) => void }) {
  const [q, setQ] = useState('');
  const [d, setD] = useState('');
  const l = useMemo(() => {
    const w = norm(q).split(' ').filter(Boolean);
    return LIB.filter((x) => (!d || x.d === d) && w.every((t) => norm(x.n).includes(t)));
  }, [q, d]);
  return (
    <Sheet title="مكتبة صور المول" say="صور جاهزة بنفس الخلفية. تنفع إذا مادتك نفسها بالضبط." onClose={onClose} wide>
      <div className="tools">
        <Seek v={q} set={setQ} ph="دوّر: كاشي، لمبة، قنفة" />
        <select aria-label="القسم" value={d} onChange={(e) => setD(e.target.value)}>
          <option value="">كل الأقسام</option>
          {DEPT.map(([k, n]) => (
            <option key={k} value={k}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <div className="lib">
        {l.map((x) => (
          <button type="button" key={x.im} onClick={() => pick(x.im)}>
            <img src={plain({ im: x.im }, true)} alt="" loading="lazy" decoding="async" width={160} height={160} />
            <span>{x.n}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
/** صورة المادة وصورها الزيادة */
export function Photos({ dir, img, photo, photos, set }: { dir: string; img: string | null; photo: string | null; photos: string[]; set: (v: { img?: string | null; photo?: string | null; photos?: string[] }) => void }) {
  const up = useUpload(dir);
  const [lib, setLib] = useState(false);
  const has = !!(img || photo);
  return (
    <section className="phs">
      <div className="main">
        {has ? <Thumb x={{ img, photo }} big /> : <span className="nil">بلا صورة</span>}
        <div>
          <Btn i="cam" y={!has} busy={up.busy} onClick={() => up.pick(false, ([p]) => p && set({ photo: p, img: null }))}>
            {up.busy ? 'ترتفع' : has ? 'بدّل الصورة' : 'ارفع صورة'}
          </Btn>
          <Btn i="img" className="ghost" onClick={() => setLib(true)}>
            من مكتبة المول
          </Btn>
          <small>صوّرها بالنهار على خلفية فاتحة، والمادة كاملة بالصورة.</small>
        </div>
      </div>
      <ul>
        {photos.map((p, i) => (
          <li key={p}>
            <img src={media(p)} alt={`صورة زيادة ${i + 1}`} width={72} height={72} />
            <button type="button" aria-label={`شيل الصورة ${i + 1}`} onClick={() => set({ photos: photos.filter((x) => x !== p) })}>
              <Icon n="x" />
            </button>
          </li>
        ))}
        {photos.length < 6 ? (
          <li>
            <button type="button" className="add" disabled={up.busy} onClick={() => up.pick(true, (l) => set({ photos: [...photos, ...l].slice(0, 6) }))}>
              <Icon n="plus" />
              صورة زيادة
            </button>
          </li>
        ) : null}
      </ul>
      {up.input}
      {lib ? (
        <Library
          onClose={() => setLib(false)}
          pick={(im) => {
            set({ img: im, photo: null });
            setLib(false);
          }}
        />
      ) : null}
    </section>
  );
}
