'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { obj, str } from '@/lib/base';
import { law, useMall } from '@/lib/engine';
import { LAW_AT, LAWS, lawParse, lawText, type LawKey, type Part } from '@/lib/legal';

const date = (t: number): string => new Date(t).toLocaleDateString('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Baghdad' });

export function Legal({ k }: { k: LawKey }) {
  const { cfg } = useMall();
  const own = cfg.rules.own.includes(k);
  /** نص صاحب المول. null: بعده يوصل. ما ينعرض الجاهز بداله لأنه مو اللي يلتزم بيه */
  const [his, setHis] = useState<{ l: Part[]; at: number } | null | 'bad'>(null);
  useEffect(() => {
    if (!own) return;
    law().then(
      (v) => {
        const x = obj(obj(v)[k]);
        const l = lawParse(str(x.own, 30_000));
        setHis(l.length ? { l, at: Number(x.at) || 0 } : 'bad');
      },
      () => setHis('bad'),
    );
  }, [own, k]);
  /* الموبايل: الأقسام شريط ينسحب، فالمفتوح لازم يبان كله */
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const n = nav.current;
    const a = n?.querySelector<HTMLElement>('[aria-current]');
    if (n && a && n.scrollWidth > n.clientWidth) n.scrollLeft += a.getBoundingClientRect().left + a.offsetWidth / 2 - n.getBoundingClientRect().left - n.clientWidth / 2;
  }, [k]);
  const title = LAWS.find((x) => x[0] === k)![1];
  const parts = own ? (his && his !== 'bad' ? his.l : []) : lawText(k, cfg.rules, cfg.contact);
  /* الشروط اللي يثبتها صاحب المول جزء من النص، فتاريخها يتقدم وياها */
  const at = own ? (his && his !== 'bad' ? his.at : 0) : Math.max(LAW_AT, cfg.rules.at);
  return (
    <div className="legal">
      <nav ref={nav} aria-label="الشروط والسياسات">
        {LAWS.map(([h, t]) => (
          <Link key={h} href={`/legal/${h}/`} aria-current={h === k ? 'page' : undefined}>
            {t}
          </Link>
        ))}
      </nav>
      <article>
        <h1>{title}</h1>
        {at ? <p className="note">آخر تحديث: {date(at)}</p> : null}
        {own && !parts.length ? <p className="load">{his === 'bad' ? 'النص ما انفتح. تأكد من الاتصال وافتح الصفحة مرة ثانية.' : 'ينفتح النص…'}</p> : null}
        {parts.map((p, i) => (
          <section key={i}>
            {p.t ? <h2>{p.t}</h2> : null}
            {p.b.map((b, j) =>
              typeof b === 'string' ? (
                <p key={j}>{b}</p>
              ) : (
                <ul key={j}>
                  {b.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
        {k !== 'sellers' ? (
          <p className="lend">
            <Link className="btn k" href="/support/">
              راسل الدعم
            </Link>
            {k === 'delete' ? (
              <Link className="btn" href="/account/">
                افتح حسابي
              </Link>
            ) : null}
            {k === 'returns' || k === 'delivery' ? (
              <Link className="btn" href="/orders/">
                افتح طلباتي
              </Link>
            ) : null}
          </p>
        ) : null}
      </article>
    </div>
  );
}
