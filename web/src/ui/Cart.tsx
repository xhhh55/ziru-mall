'use client';
import Link from 'next/link';
import { cnt, fmt, nItems, nShops } from '@/lib/base';
import { applySaving, ask, byShop, saver, setQty, toast, useMall } from '@/lib/engine';
import { face } from '@/lib/pics';
import { Empty, Price, Shot, Stepper } from './bits';
import { Icon } from './Icon';
import { Cash, Ship, ShopRate } from './Trust';

export function Cart() {
  const { cfg, home, mode } = useMall();
  const g = byShop();
  if (!g.length && mode === 'wait' && home.spaces.length) return <p className="load">تنفتح السلة…</p>;
  if (!g.length) return <Empty title="سلتك فارغة" text="افتح السوق أو المحلات، وأي شي يعجبك ضيفه هنا." />;
  const sub = g.reduce((a, b) => a + b.sub, 0);
  const fee = g.reduce((a, b) => a + b.shop.fee, 0);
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
                      <Price n={x.p} u={x.u} was={x.w} />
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
              <Ship s={b.shop} sub={b.sub} />
              {b.shop.min && b.sub < b.shop.min ? (
                <p className="warn">
                  باقي {fmt(b.shop.min - b.sub)} د.ع لأقل طلب، والمحل ممكن يعتذر. <Link href={`/store/?id=${b.shop.id}`}>كمّل من نفس المحل</Link>
                </p>
              ) : null}
              <footer>
                <span>
                  {fmt(b.sub)} بضاعة + {b.shop.fee ? `${fmt(b.shop.fee)} توصيل` : 'توصيل مجاني'}
                </span>
                <p>
                  تدفع لسائق المحل <Price n={b.sub + b.shop.fee} />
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
              <dd>{fee ? fmt(fee) : 'مجاني'}</dd>
            </div>
          </dl>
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
            <Link className="btn y wide" href="/checkout/">
              كمّل الطلب
            </Link>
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
