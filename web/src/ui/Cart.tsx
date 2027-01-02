'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cnt, fmt, nItems, nShops } from '@/lib/base';
import { optText, ranged } from '@/lib/catalog';
import { applySaving, ask, byShop, pick, saver, setPlace, setQty, toast, useMall } from '@/lib/engine';
import { face } from '@/lib/pics';
import { asksGov, GOVS } from '@/lib/zone';
import { AREAS } from './Auth';
import { Empty, Price, Shot, Stepper } from './bits';
import type { Offer } from '@/lib/types';
import { Icon } from './Icon';
import { Cash, Ship, ShopRate } from './Trust';

/** منطقة التوصيل: تنسأل بس إذا محل بالسلة أجرته تفرق حسب المكان */
function Where() {
  const { place } = useMall();
  const [v, setV] = useState(place.area);
  useEffect(() => setV(place.area), [place.area]);
  const shops = byShop().map((b) => b.shop);
  if (!shops.some((s) => s.zones?.length)) return null;
  return (
    <section className="where" aria-labelledby="wh">
      <div>
        <h2 id="wh">وين نوصّل؟</h2>
        <p>{place.area ? 'الأجرة محسوبة لهذا المكان.' : 'أجرة التوصيل تفرق حسب المنطقة. اكتب منطقتك حتى تنحسب.'}</p>
      </div>
      {asksGov(shops) || place.gov !== GOVS[0] ? (
        <label>
          المحافظة
          <select value={place.gov} onChange={(e) => setPlace({ ...place, gov: e.target.value })}>
            {GOVS.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
      ) : null}
      <label>
        المنطقة
        <input
          list="areas4"
          value={v}
          maxLength={40}
          autoComplete="address-level2"
          onChange={(e) => {
            setV(e.target.value);
            setPlace({ ...place, area: e.target.value });
          }}
          onBlur={() => setV(place.area)}
        />
      </label>
      <datalist id="areas4">
        {AREAS.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
    </section>
  );
}

export function Cart() {
  const { cat, cfg, home, mode, place } = useMall();
  const g = byShop();
  if (!g.length && mode === 'wait' && home.spaces.length) return <p className="load">تنفتح السلة…</p>;
  if (!g.length) return <Empty title="سلتك فارغة" text="افتح السوق أو المحلات، وأي شي يعجبك ضيفه هنا." />;
  const sub = g.reduce((a, b) => a + b.sub, 0);
  const fee = g.reduce((a, b) => a + b.fee, 0);
  const far = g.filter((b) => b.far && place.area);
  const none = far.length === g.length;
  const half = g.some((b) => b.pick);
  const swap = (x: Offer, q: number, space: string): void => {
    const p = x.vs ? x : cat.byId.get(x.par ?? '');
    if (p) pick({ x: p, q, swap: { space, id: x.id } });
  };
  const cut = saver();
  return (
    <div className="cart">
      <header className="chead">
        <h1>السلة</h1>
        <p>
          {g.length > 1
            ? `سلتك من ${nShops(g.length)}، فتوصلك ${cnt(g.length, 'شحنة وحدة', 'شحنتين', 'شحنات', 'شحنة')}. كل محل يوصّل طلبه وحده، وتدفعله نقداً من يوصلك.`
            : 'المحل يوصّلك الطلب، وتدفعله نقداً من يوصلك.'}
        </p>
      </header>
      <div className="two">
        <div>
          {cut ? (
            <section className="save">
              <div>
                <h2>توفّر {fmt(cut.save)} د.ع</h2>
                <p>{cut.after < cut.before ? `نفس المواد من ${nShops(cut.after)} بدل ${nShops(cut.before)}، والتوصيل محسوب.` : 'نفس المواد من محلات أرخص، والتوصيل محسوب.'}</p>
                <details>
                  <summary>شوف التبديلات</summary>
                  <ul>
                    {cut.swaps.map((s) => (
                      <li key={s.from.id}>
                        {s.to.n}: من {s.from.shop.name} إلى {s.to.shop.name}، {fmt(s.to.p * s.q)} بدل {fmt(s.from.p * s.q)}
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
              <button
                type="button"
                className="btn y"
                onClick={() => {
                  applySaving(cut);
                  toast(`وفّرت ${fmt(cut.save)} د.ع`);
                }}
              >
                بدّلها
              </button>
            </section>
          ) : null}
          <Where />
          {g.map((b, i) => (
            <section className="basket" key={b.shop.id} aria-label={`طلبك من ${b.shop.name}`}>
              <header>
                <img src={face(cfg, b.shop)} width={800} height={1200} alt="" loading="lazy" />
                <div>
                  <small>{g.length > 1 ? `شحنة ${i + 1} من ${g.length}` : 'شحنة وحدة'}</small>
                  <h2>
                    <Link href={`/store/?id=${b.shop.id}`}>{b.shop.name}</Link>
                  </h2>
                  <p>
                    {b.shop.area}
                    {b.shop.sample ? '، محل نموذج' : ''} <ShopRate s={b.shop} small />
                  </p>
                </div>
              </header>
              <ul>
                {b.l.map(({ x, q, s }) => (
                  <li key={s.id + x.id}>
                    <Link href={`/product/?id=${x.id}`} className="bp" tabIndex={-1} aria-hidden="true">
                      <Shot x={x} sizes="200px" />
                    </Link>
                    <div>
                      <Link href={`/product/?id=${x.id}`}>{x.n}</Link>
                      <Price n={x.p} u={x.u} was={x.w} from={ranged(x)} />
                      {x.vs?.length ? (
                        <button type="button" className="lnk bad" onClick={() => swap(x, q, s.id)}>
                          اختار {x.vs.some((v) => v.o.c) ? 'اللون' : ''}
                          {x.vs.some((v) => v.o.c) && x.vs.some((v) => v.o.s) ? ' و' : ''}
                          {x.vs.some((v) => v.o.s) ? 'المقاس' : ''}
                        </button>
                      ) : x.par && (cat.kids.get(x.par)?.length ?? 0) > 1 ? (
                        <button type="button" className="lnk" aria-label={`بدّل ${optText(x.o)}`} onClick={() => swap(x, q, s.id)}>
                          بدّلها
                        </button>
                      ) : null}
                      {x.st !== undefined && q > x.st ? <em>باقي {fmt(x.st)} بس</em> : null}
                    </div>
                    <Stepper v={q} label={`كمية ${x.n}`} set={(n) => setQty(s.id, x.id, n)} />
                    <b className="lt">{fmt(Math.round(x.p * q))}</b>
                    <button
                      type="button"
                      className="x"
                      aria-label={`شيل ${x.n}`}
                      onClick={() => {
                        setQty(s.id, x.id, 0);
                        toast(`انشالت ${x.n}`);
                      }}
                    >
                      <Icon n="trash" />
                    </button>
                  </li>
                ))}
              </ul>
              <Ship b={b} area={place.area} />
              {b.shop.min && b.sub < b.shop.min ? (
                <p className="warn">
                  باقي {fmt(b.shop.min - b.sub)} د.ع لأقل طلب، والمحل ممكن يعتذر. <Link href={`/store/?id=${b.shop.id}`}>كمّل من نفس المحل</Link>
                </p>
              ) : null}
              <footer>
                <span>
                  {fmt(b.sub)} بضاعة{b.far && place.area ? '' : ` + ${b.fee ? `${fmt(b.fee)} توصيل` : 'توصيل مجاني'}`}
                </span>
                <p>
                  تدفع لسائق المحل <Price n={b.sub + b.fee} />
                </p>
              </footer>
            </section>
          ))}
        </div>
        <aside className="sum">
          <h2>المجموع</h2>
          <dl>
            <div>
              <dt>{nItems(g.reduce((a, b) => a + b.l.length, 0))}</dt>
              <dd>{fmt(sub)}</dd>
            </div>
            <div>
              <dt>توصيل {nShops(g.length)}</dt>
              <dd>{fee ? fmt(fee) : none ? 'ما يوصل' : 'مجاني'}</dd>
            </div>
          </dl>
          {far.length ? <p className="warn">{far.map((b) => b.shop.name).join('، ')}: ما يوصل إلى {place.area}. بدّل المنطقة أو شيل مواده.</p> : null}
          {g.length > 1 ? (
            <details className="cashd">
              <summary>كم أحضّر لكل محل؟</summary>
              <Cash g={g} />
            </details>
          ) : null}
          <div className="payup">
            <p className="tot">
              <Price n={sub + fee} />
            </p>
            {half ? (
              <p className="warn">بعد ما اخترت لون أو مقاس مادة بسلتك. اختارها وكمّل.</p>
            ) : none ? (
              <button type="button" className="btn y wide" disabled>
                ما يوصل لمنطقتك
              </button>
            ) : (
              <Link className="btn y wide" href="/checkout/">
                كمّل الطلب
              </Link>
            )}
          </div>
          <Link className="lnk" href="/quote/?new=1" onClick={() => ask({ lines: g.flatMap((b) => b.l).map(({ x, q }) => ({ n: x.n, q, u: x.u, d: x.d, i: x.id })) })}>
            خلي محلات ثانية تسعّرها
          </Link>
          <p className="paid">
            <Icon n="cash" />
            الدفع نقداً عند الاستلام، وماكو أي مبلغ تدفعه هسه.
          </p>
        </aside>
      </div>
    </div>
  );
}
