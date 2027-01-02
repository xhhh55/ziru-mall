'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAbout } from '@/lib/about';
import { asset, fmt, nShops, qty } from '@/lib/base';
import { box, canTry, canTurn, DEPTS, height, ranged, SPACES, uniq } from '@/lib/catalog';
import { add, inCart, pick, reviews, useMall } from '@/lib/engine';
import { face } from '@/lib/pics';
import { TIPS } from '@/lib/tips';
import type { Offer, SpaceKey } from '@/lib/types';
import { cut, nRates } from '@/lib/trust';
import { Back, Badge, Empty, Fav, Grid, Live, Price, Shot, Stars, Stepper } from './bits';
import { missing, Opts, useOpt } from './Opts';
import { Need } from './Need';
import { note, Seen } from './Shelf';
import { Icon } from './Icon';
import { InRoom } from './InRoom';
import { ShopRate } from './Trust';

/* المجسم ومحرّكه ينزلون بس من يضغط الزبون */
const Turn = dynamic(() => import('./Turn'), { ssr: false });

/* قسم انضاف من اللوحة ما عنده نصائح خاصة */
const ANY = ['اقرا القياس والمواصفات قبل ما تطلب.', 'افتح المادة وافحصها قبل ما تدفع للسائق.', 'خلي الوصل، تحتاجه إذا ردت ترجّع.'];

interface Review {
  id: number;
  name: string;
  stars: number;
  body: string;
  reply: string;
}
function Reviews({ x }: { x: Offer }) {
  const id = x.id;
  const [l, setL] = useState<Review[]>([]);
  useEffect(() => {
    let on = true;
    reviews(id).then((r) => on && setL(r), console.warn);
    return () => {
      on = false;
    };
  }, [id]);
  const all = Math.max(l.length, x.rn ?? 0);
  return (
    <section className="revs" id="revs">
      <header>
        <h2>تقييم اللي اشتروها</h2>
        {l.length && x.rn ? (
          <>
            <p className="big">
              <b>{fmt(Math.round((x.r ?? 0) * 10) / 10)}</b>
              <Stars r={x.r ?? 0} />
              <small>{nRates(all)}</small>
            </p>
            {/* توزيع آخر التقييمات */}
            <ol className="dist" aria-label="توزيع النجوم">
              {[5, 4, 3, 2, 1].map((n) => {
                const k = l.filter((r) => r.stars === n).length;
                return (
                  <li key={n}>
                    <span>{n}</span>
                    <i style={{ '--p': k / l.length } as React.CSSProperties} />
                    <small>{fmt(k)}</small>
                  </li>
                );
              })}
            </ol>
          </>
        ) : (
          <p>بعدها ما عليها تقييم. التقييم ينفتح لكل واحد يشتريها، من صفحة طلباته بعد ما توصله.</p>
        )}
      </header>
      <ul>
        {l.map((r) => (
          <li key={r.id}>
            <Stars r={r.stars} />
            <b>{r.name}</b>
            {r.body ? <p>{r.body}</p> : null}
            {r.reply ? <p className="rep">رد المحل: {r.reply}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** كل مادة صفحتها من جديد، حتى اختيار المادة القديمة ما يبقى */
export function Product() {
  const id = useSearchParams().get('id') ?? '';
  return <Body key={id} id={id} />;
}
function Body({ id }: { id: string }) {
  const { cat, cfg, home, mode } = useMall();
  /* رابط لون بعينه يفتح مادته وهو مختار */
  const hit = cat.byId.get(id);
  const x = hit?.par ? cat.byId.get(hit.par) : hit;
  const o = useOpt(x, hit?.par ? hit : undefined);
  const [n, setN] = useState(1);
  const [live, setLive] = useState(false);
  const [bad, setBad] = useState(false);
  /** 0 الصورة الأساسية، وبعدها باقي الصور */
  const [pic, setPic] = useState(0);
  /* محل حاط صورته الخاصة: وصف صورتنا ما ينطبق على بضاعته */
  const about = useAbout(x?.ph ? null : (x?.im ?? null));
  const say = x?.ab ?? about?.[0];
  const real = x?.id;
  useEffect(() => {
    if (real) note(real);
  }, [real]);
  const on = o.now?.id;
  useEffect(() => setPic(0), [on]);
  if (!x) return mode === 'wait' && id ? <p className="load">يفتح…</p> : <Empty title="ما لكينا هذي المادة" text="يمكن المحل شالها. دوّر على بديل بالسوق." />;
  /** اللي ينباع هسه: اللون المختار، أو المادة نفسها */
  const y = o.now ?? x;
  const miss = missing(o);
  const others = cat.same(x).filter((y) => y.id !== x.id);
  const h = height(x);
  const fits = x.im ? (Object.keys(SPACES) as SpaceKey[]).filter((k) => SPACES[k].im.includes(x.im!)).slice(0, 4) : [];
  /* المواد اللي تكمّلها، من أرخص محل */
  const need = (about?.[1] ?? [])
    .map((im) => cat.items.filter((y) => y.im === im).sort((a, b) => a.p - b.p)[0])
    .filter((y): y is Offer => !!y)
    .slice(0, 4);
  const near = uniq(
    cat,
    cat.items.filter((y) => y.d === x.d && y.im !== x.im && !need.some((z) => z.im === y.im)),
  ).slice(0, 4);
  const b = box(x);
  const g2 = !x.ph && !!x.im;
  /* الصور: الأساسية، وبمكانها، وبعدها اللي رفعها المحل */
  const ids: (string | null)[] = [null, ...(g2 ? [null] : []), ...(x.xp ?? [])];
  const have = inCart(y.id, home);
  const best = others.length ? Math.min(...others.map((y) => y.p)) : 0;
  const pay = (
    <button type="button" className="btn y big" disabled={y.st === 0 || n <= 0} onClick={() => (miss ? pick({ x, q: n }) : add(y.id, n))}>
      {miss ? null : <Icon n="cart" />}
      {miss || 'أضف للسلة'}
    </button>
  );
  return (
    <div className="prod">
      <div className="pmain">
        <figure>
          <Back />
          <Badge x={x} />
          {pic && ids[pic] ? (
            <img src={ids[pic]!} alt={`${x.n}، صورة ${pic + 1}`} />
          ) : pic ? (
            <Live x={x} alt={`${x.n} بمكانها`} eager sizes="(max-width: 900px) 100vw, 56vw" />
          ) : (
            <Shot x={y} alt={y.n} eager sizes="(max-width: 900px) 100vw, 56vw" />
          )}
          {live ? (
            <Turn
              x={x}
              fail={() => {
                setLive(false);
                setBad(true);
              }}
            />
          ) : null}
          {ids.length > 1 && !live ? (
            <div className="thumbs" role="group" aria-label="صور المنتج">
              <button type="button" aria-pressed={!pic} aria-label="القطعة وحدها" onClick={() => setPic(0)}>
                <Shot x={y} sizes="72px" />
              </button>
              {ids.slice(1).map((p, i) => (
                <button type="button" key={p ?? 'at'} aria-pressed={pic === i + 1} aria-label={p ? `صورة ${i + 2}` : 'القطعة بمكانها'} onClick={() => setPic(i + 1)}>
                  {p ? <img src={p} alt="" loading="lazy" /> : <Live x={x} sizes="72px" />}
                </button>
              ))}
            </div>
          ) : null}
          {canTurn(x) ? (
            <div className="ways3">
              <button type="button" className="btn" aria-pressed={live} disabled={bad} onClick={() => setLive(!live)}>
                <Icon n={live ? 'img' : 'rot'} />
                {live ? 'رجّع الصورة' : bad ? 'المجسم ما يشتغل بهذا الجهاز' : 'دوّرها 3D'}
              </button>
              <InRoom x={x} />
            </div>
          ) : null}
        </figure>
        <div className="pinfo">
          <div className="phead">
            <h1>{x.n}</h1>
            <Fav id={x.id} name={x.n} />
          </div>
          {x.rn ? (
            <a className="rlink" href="#revs">
              <Stars r={x.r ?? 0} n={x.rn} />
            </a>
          ) : null}
          <Price n={y.p} u={y.u} was={y.w} from={!o.now && ranged(x)} />
          {cut(y) ? <p className="less">توفّر {fmt(y.w! - y.p)} د.ع على السعر القديم</p> : null}
          {best > x.p ? <p className="less">أقل سعر بين {nShops(others.length + 1)} بالمول</p> : null}
          {o.l.length ? <Opts o={o} /> : null}
          {say ? <p className="lead">{say}</p> : null}
          {b && b[2] > 3 ? (
            <dl className="dim3">
              <div>
                <dt>العرض</dt>
                <dd>{fmt(b[0])} سم</dd>
              </div>
              <div>
                <dt>العمق</dt>
                <dd>{fmt(b[1])} سم</dd>
              </div>
              <div>
                <dt>الارتفاع</dt>
                <dd>{fmt(b[2])} سم</dd>
              </div>
            </dl>
          ) : h ? (
            <p className="tallis">الارتفاع {h} سم</p>
          ) : null}
          {y.st !== undefined && (o.now || !x.vs || x.st === 0) ? <p className="left">{y.st === 0 ? (o.now ? 'هذا الخيار خلص من المحل' : 'خلصت من المحل') : `باقي ${qty(y.st, y.u)}`}</p> : null}
          <Need x={x} set={setN} />
          <div className="buy">
            <div className="qrow">
              <Stepper v={n} set={setN} label={`الكمية بال${x.u}`} />
              <p>
                <small>{qty(n, x.u)}</small>
                <b>{fmt(Math.round(y.p * n))}</b> د.ع
              </p>
            </div>
            {pay}
          </div>
          {have ? (
            <p className="have" role="status">
              <Icon n="ok" />
              <span>{qty(have, x.u)} بسلتك</span>
              <Link href="/cart/">افتح السلة</Link>
            </p>
          ) : null}
          <div className="prow">
            {canTry(x) ? (
              <a className="btn" href={asset('studio.html')} onClick={() => sessionStorage.setItem('tsh_try', x.im ?? '')}>
                <Icon n="cam" />
                جرّبها بصورتك
              </a>
            ) : null}
          </div>
          <Link className="pshop" href={`/store/?id=${x.shop.id}`}>
            <img src={face(cfg, x.shop)} width={800} height={1200} alt="" loading="lazy" />
            <span>
              <b>{x.shop.name}</b>
              <small>
                {x.shop.area}
                {x.shop.sample ? '، محل نموذج للعرض' : ''}
              </small>
              <ShopRate s={x.shop} />
            </span>
            <Icon n="next" />
          </Link>
        </div>
      </div>
      <div className="duo">
        <section>
          <h2>قبل ما تشتري</h2>
          <ul className="tips">
            {(TIPS[x.d] ?? ANY).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          {fits.length ? (
            <div className="chips">
              <span>تناسب</span>
              {fits.map((k) => (
                <Link key={k} href={`/market/?s=${k}`}>
                  {SPACES[k].n}
                </Link>
              ))}
            </div>
          ) : null}
        </section>
      </div>
      {need.length ? (
        <section className="near">
          <h2>تحتاج وياها</h2>
          <Grid l={need} />
        </section>
      ) : null}
      <Reviews x={x} />
      {near.length ? (
        <section className="near">
          <h2>
            <Link href={`/market/?d=${x.d}`}>بعد من {DEPTS[x.d]}</Link>
          </h2>
          <Grid l={near} />
        </section>
      ) : null}
      <Seen skip={x.id} />
      <div className="buybar">
        <Price n={y.p * (n || 1)} from={!o.now && ranged(x)} />
        {pay}
      </div>
    </div>
  );
}
