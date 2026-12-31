'use client';
// البحث: حقل ثابت بالشريط، والنتائج تطلع وانت تكتب: أقسام، محلات، وبضاعة بأسعارها
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { arr, asset, cnt, store } from '@/lib/base';
import { DEPTS, groupOf } from '@/lib/catalog';
import { ask, mall, useMall } from '@/lib/engine';
import { find, TRY, type Found } from '@/lib/find';
import { face } from '@/lib/pics';
import { stars } from '@/lib/trust';
import { Plus, Price, Shot, Stars } from './bits';
import { Icon } from './Icon';

let show: ((word: string) => void) | null = null;
export const openFind = (word = ''): boolean => {
  show?.(word);
  return !!show;
};

/** زر بشكل حقل: يفتح البحث بمكانه */
export const Seek = ({ word = '' }: { word?: string }) => (
  <a className="seek" aria-haspopup="dialog" href={asset('market/?find=1')} onClick={(e) => openFind(word) && e.preventDefault()}>
    <Icon n="find" />
    <span>{word || 'دوّر على مادة، محل، أو قسم'}</span>
  </a>
);
const SEEN = 'zm_find';
const seen = (): string[] =>
  arr(store.get(SEEN))
    .filter((x): x is string => typeof x === 'string')
    .slice(0, 6);

export function Finder() {
  const { cat, cfg } = useMall();
  const router = useRouter();
  const path = usePathname();
  const now = useSearchParams().has('find');
  const [q, setQ] = useState('');
  const [old, setOld] = useState<string[]>([]);
  const [tries, setTries] = useState<string[]>([]);
  const box = useRef<HTMLDialogElement>(null);
  const inp = useRef<HTMLInputElement>(null);
  const r = useMemo<Found | null>(() => (q.trim().length > 1 ? find(cat, q, 120) : null), [cat, q]);
  useEffect(() => {
    show = (word) => {
      setQ(word);
      setOld(seen());
      /* اقتراح ما يطلع شي ما ينعرض */
      const c = mall().cat;
      setTries(TRY.filter((t) => !c.items.length || find(c, t, 3).items.length));
      if (!box.current?.open) box.current?.showModal();
      inp.current?.focus();
      requestAnimationFrame(() => inp.current?.select());
    };
    return () => {
      show = null;
    };
  }, []);
  useEffect(() => box.current?.close(), [path]);
  useEffect(() => {
    if (now) openFind();
  }, [now]);
  const shut = (): void => box.current?.close();
  /** الكلمة تنحفظ بهذا الجهاز بس، حتى يرجع لها بضغطة */
  const keep = (): void => {
    const w = q.trim().slice(0, 60);
    if (w.length > 1) store.set(SEEN, [w, ...seen().filter((x) => x !== w)].slice(0, 6));
    shut();
  };
  const all = `/market/?q=${encodeURIComponent(q.trim())}`;
  const words = (l: string[], t: string) => (
    <section>
      <h2>{t}</h2>
      <div className="chips">
        {l.map((w) => (
          <button
            type="button"
            key={w}
            onClick={() => {
              setQ(w);
              inp.current?.focus();
            }}
          >
            {w}
          </button>
        ))}
      </div>
    </section>
  );
  return (
    <dialog ref={box} className="finder" aria-label="البحث بالمول" onClick={(e) => e.target === box.current && shut()}>
      <div>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (!q.trim()) return;
            keep();
            router.push(all);
          }}
        >
          <Icon n="find" />
          <input
            ref={inp}
            type="search"
            value={q}
            maxLength={120}
            autoComplete="off"
            enterKeyHint="search"
            placeholder="دوّر على مادة، محل، أو قسم"
            aria-label="دوّر بالمول"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && shut()}
          />
          <button type="button" className="x" aria-label="سد البحث" onClick={shut}>
            <Icon n="x" />
          </button>
        </form>
        {r ? (
          <div className="sres" data-side={r.depts.length || r.shops.length ? '' : undefined}>
            {r.items.length ? (
              <section>
                <h2>بضاعة</h2>
                <ul>
                  {r.items.slice(0, 7).map((x) => (
                    <li key={x.id}>
                      <Shot x={x} sizes="76px" />
                      <div>
                        <Link href={`/product/?id=${x.id}`} onClick={keep}>
                          {x.n}
                        </Link>
                        <small>{x.shop.name}</small>
                        <Price n={x.p} u={x.u} was={x.w} />
                      </div>
                      <Plus x={x} />
                    </li>
                  ))}
                </ul>
                <Link className="btn wide" href={all} onClick={keep}>
                  شوف {cnt(r.items.length, 'النتيجة', 'النتيجتين', 'نتائج', 'نتيجة')}
                </Link>
              </section>
            ) : (
              <div className="none">
                <p>ما لكينا بضاعة بهذا الوصف. جرّب كلمة ثانية، أو اطلبها والمحلات تسعّرها.</p>
                <Link
                  className="btn"
                  href="/quote/?new=1"
                  onClick={() => {
                    ask({ lines: [{ n: q.trim().slice(0, 70), q: 1, u: 'قطعة' }] });
                    shut();
                  }}
                >
                  اطلب تسعيرة
                </Link>
              </div>
            )}
            {r.depts.length || r.shops.length ? (
              <aside>
                {r.depts.length ? (
                  <section>
                    <h2>أقسام</h2>
                    {r.depts.map((d) => (
                      <Link key={d} className="srow" href={`/market/?d=${d}`} onClick={keep}>
                        <img src={asset(`img/c/${groupOf(d).k}-s.webp`)} width={420} height={560} alt="" />
                        <b>{DEPTS[d]}</b>
                        <small>{groupOf(d).n}</small>
                      </Link>
                    ))}
                  </section>
                ) : null}
                {r.shops.length ? (
                  <section>
                    <h2>{r.named ? 'محلات' : 'محلات تبيعها'}</h2>
                    {r.shops.slice(0, 4).map((s) => {
                      const v = stars(s);
                      return (
                        <Link key={s.id} className="srow" href={`/store/?id=${s.id}`} onClick={keep}>
                          <img src={face(cfg, s)} width={800} height={1200} alt="" />
                          <b>{s.name}</b>
                          {v ? <Stars r={v.r} n={v.n} small /> : <small>{s.area}</small>}
                        </Link>
                      );
                    })}
                  </section>
                ) : null}
              </aside>
            ) : null}
          </div>
        ) : (
          <div className="sidle">
            {old.length ? words(old, 'آخر ما دوّرت عليه') : null}
            {tries.length ? words(tries, 'اكتبها مثل ما تحچيها') : null}
            <section>
              <h2>الأقسام</h2>
              <nav className="chips" aria-label="الأقسام">
                {cat.groups.map((g) => (
                  <Link key={g.k} href={`/market/?g=${g.k}`} onClick={shut}>
                    {g.n}
                  </Link>
                ))}
              </nav>
            </section>
          </div>
        )}
      </div>
    </dialog>
  );
}
