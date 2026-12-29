'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { asset, fmt, nItems, num, qty, obj, store } from '@/lib/base';
import { areas, CEIL, FLOOR, plan, RULES, WALL, WIN, type Room, type Rules } from '@/lib/calc';
import { texture } from '@/lib/catalog';
import { add, ask, toast, useMall } from '@/lib/engine';
import type { QLine } from '@/lib/quotes';
import { PAINT } from '@/lib/room';
import { Price, Shot, Stepper } from './bits';
import { Icon } from './Icon';
import { RoomCanvas } from './RoomCanvas';

const NONE = 'خليه مثل ما هو';
const SW = new Set(
  'cer_white concrete cotto glaze granite interlock marble_beige marble_carrara marble_green marble_mosul microcement parq_herring parq_oak parq_smoked parq_walnut porc_beige porc_grey slats stone terrazzo woodtile brick'.split(
    ' ',
  ),
);
const swatch = (im: string): string => (SW.has(im) ? `url(${texture(im, true)})` : 'none');

/** رسم الغرفة بمنظور متوازي وبنفس النسب، والخامة على الأرضية والحيطان */
function Drawing({ r, floor, wall, paint }: { r: Room; floor: string; wall: string; paint: string }) {
  const c = Math.cos(Math.PI / 6);
  const s = 0.5;
  const w = (r.l + r.w) * c;
  const h = (r.l + r.w) * s + r.h;
  const k = Math.min(520 / w, 360 / h);
  const p = (x: number, y: number, z: number): string => `${(260 + ((x - y) * c - ((r.l - r.w) * c) / 2) * k).toFixed(1)},${(20 + ((x + y) * s + r.h - z) * k).toFixed(1)}`;
  const m = (dx: string, dy: string, o: string): string => {
    const [ox, oy] = o.split(',').map(Number) as [number, number];
    const [ax, ay] = dx.split(',').map(Number) as [number, number];
    const [bx, by] = dy.split(',').map(Number) as [number, number];
    return `matrix(${ax - ox} ${ay - oy} ${bx - ox} ${by - oy} ${ox} ${oy})`;
  };
  /* بلاطة الصورة تغطي 1.6 متر، فالخامة تبقى بقياسها الحقيقي */
  const T = 1.6;
  const face = (id: string, im: string, a: string, b: string, o: string, pts: string, shade: number, col: string) => (
    <>
      {SW.has(im) ? (
        <defs>
          <pattern id={id} width={T} height={T} patternUnits="userSpaceOnUse" patternTransform={m(a, b, o)}>
            <image href={asset(`img/x/${im}.webp`)} width={T} height={T} preserveAspectRatio="none" />
          </pattern>
        </defs>
      ) : null}
      <polygon points={pts} fill={SW.has(im) ? `url(#${id})` : col} />
      <polygon points={pts} fill="#000" opacity={shade} />
    </>
  );
  const col = wall === 'paint_color' ? paint : '#f4f4f2';
  const win = (i: number) => {
    const x = (r.l * (i + 1)) / (r.wins + 1);
    const a = Math.sqrt(WIN) / 2;
    if (x - a < 0 || x + a > r.l || r.h < 2) return null;
    return <polygon key={i} points={[p(x - a, 0, 0.9), p(x + a, 0, 0.9), p(x + a, 0, 2.1), p(x - a, 0, 2.1)].join(' ')} fill="#cfe0ea" stroke="#0b0b0b" strokeWidth="2" />;
  };
  const door = (i: number) => {
    const y = (r.w * (i + 1)) / (r.doors + 1);
    if (y - 0.45 < 0 || y + 0.45 > r.w || r.h < 2.1) return null;
    return <polygon key={i} points={[p(0, y - 0.45, 0), p(0, y + 0.45, 0), p(0, y + 0.45, 2.1), p(0, y - 0.45, 2.1)].join(' ')} fill="#ffffff" stroke="#0b0b0b" strokeWidth="2" />;
  };
  return (
    <svg className="iso" viewBox={`0 0 520 ${(40 + h * k).toFixed(0)}`} role="img" aria-label={`غرفة ${fmt(r.l)} في ${fmt(r.w)} متر، ارتفاعها ${fmt(r.h)}`}>
      {face('fl', floor, p(1, 0, 0), p(0, 1, 0), p(0, 0, 0), [p(0, 0, 0), p(r.l, 0, 0), p(r.l, r.w, 0), p(0, r.w, 0)].join(' '), 0, '#d9d9d6')}
      {face('wa', wall, p(1, 0, r.h), p(0, 0, r.h - 1), p(0, 0, r.h), [p(0, 0, 0), p(r.l, 0, 0), p(r.l, 0, r.h), p(0, 0, r.h)].join(' '), 0.05, col)}
      {face('wb', wall, p(0, 1, r.h), p(0, 0, r.h - 1), p(0, 0, r.h), [p(0, 0, 0), p(0, r.w, 0), p(0, r.w, r.h), p(0, 0, r.h)].join(' '), 0.16, col)}
      {Array.from({ length: Math.min(4, r.wins) }, (_, i) => win(i))}
      {Array.from({ length: Math.min(4, r.doors) }, (_, i) => door(i))}
    </svg>
  );
}

const LIM: Record<keyof Room, [string, string, number, number, number]> = {
  l: ['الطول', 'متر', 0.5, 1, 40],
  w: ['العرض', 'متر', 0.5, 1, 40],
  h: ['الارتفاع', 'متر', 0.1, 2, 8],
  doors: ['الأبواب', '', 1, 0, 10],
  wins: ['الشبابيك', '', 1, 0, 20],
};
const RL: [keyof Rules, string, string, number, number][] = [
  ['waste', 'الزايد للقص والكسر', '%', 0, 30],
  ['coats', 'عدد وجوه الصبغ', 'وجه', 1, 4],
  ['paint', 'اللتر يغطي', 'م²', 4, 16],
  ['glue', 'لاصق للمتر', 'كغم', 2, 10],
  ['grout', 'ترويبة للمتر', 'كغم', 0.1, 3],
  ['putty', 'معجون للمتر', 'كغم', 0, 4],
];

export function Calculator() {
  const { cat } = useMall();
  const [r, setR] = useState<Room>({ l: 5, w: 4, h: 3, doors: 1, wins: 1 });
  const [k, setK] = useState({ floor: 'porc_beige', wall: 'paint_color', ceil: 'ceiling' });
  const [paint, setPaint] = useState(PAINT[0]![1]);
  const [u, setU] = useState<Rules>(RULES);
  const [shop, setShop] = useState<Record<string, string>>({});
  const [off, setOff] = useState(new Set<string>());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const s = obj(store.get('zm_calc'));
    const a = obj(s.r);
    if (a.l) setR({ l: num(a.l, 1, 40), w: num(a.w, 1, 40), h: num(a.h, 2, 8), doors: num(a.doors, 0, 10), wins: num(a.wins, 0, 20) });
    /* الخامات اللي اختارها ترجع وياه، وحتى اللي اختارها من الرئيسية */
    const m = obj(s.k);
    const ok = (v: unknown, l: string[], or: string): string => (typeof v === 'string' && (v === '' || l.includes(v)) ? v : or);
    setK((o) => ({ floor: ok(m.floor, FLOOR, o.floor), wall: ok(m.wall, WALL, o.wall), ceil: ok(m.ceil, CEIL, o.ceil) }));
    if (PAINT.some(([, c]) => c === s.paint)) setPaint(s.paint as string);
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) store.set('zm_calc', { r, k, paint });
  }, [r, k, paint, ready]);
  const a = areas(r);
  const rows = useMemo(() => plan(cat, r, k, u), [cat, r, k, u]);
  const live = rows.filter((x) => !off.has(x.key)).map((x) => ({ ...x, at: x.offers.find((o) => o.id === shop[x.key]) ?? x.offers[0]! }));
  const total = live.reduce((s, x) => s + x.at.p * x.q, 0);
  const names = (list: string[]): [string, string][] =>
    list
      .filter((im) => !im || cat.items.some((x) => x.im === im))
      .map((im) => [
        im,
        im
          ? im === 'paint_white'
            ? 'صبغ أبيض'
            : im === 'paint_color'
              ? 'صبغ ملون'
              : im === 'ceiling'
                ? 'سقف ثانوي جبسم'
                : cat.items.find((x) => x.im === im)!.n.replace(/ \d+×\d+| \d+ ملم/, '')
          : NONE,
      ]);
  const mat = (key: 'floor' | 'wall' | 'ceil', label: string, list: string[]) => (
    <fieldset className="mats">
      <legend>{label}</legend>
      <div>
        {names(list).map(([im, n]) => (
          <button type="button" key={im} aria-pressed={k[key] === im} onClick={() => setK({ ...k, [key]: im })}>
            <i
              data-c={im.startsWith('paint') || im === 'ceiling' || im === 'zellige' ? im : undefined}
              style={im === 'zellige' ? undefined : { backgroundImage: swatch(im), backgroundColor: im === 'paint_color' ? paint : undefined }}
            />
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  );
  /* الخلاصة: صافي المساحة، الهدر، والمجموع، لكل سطح ينفرش */
  const main = live.filter((x) => x.key === 'floor' || x.key === 'wall' || x.key === 'ceil');
  const more = live.filter((x) => !main.includes(x));
  const put = (l: typeof live, t: string): void => {
    for (const x of l) add(x.at.id, x.q, true);
    toast(t, { label: 'افتح السلة', run: () => location.assign(asset('cart/')) });
  };
  const m2 = (x: string): number => (x === 'floor' ? a.floor : x === 'wall' ? a.walls : a.ceil);
  /* المول بعده ما بيه هالخامات: الكمية تنحسب من القياس وحده وتروح تسعيرة */
  const bare = !rows.length;
  const spare = 1 + u.waste / 100;
  const litres = (m: number): number => Math.ceil((m * u.coats) / u.paint / 18);
  const want: QLine[] = [];
  if (k.floor) want.push({ n: 'كاشي أرضية', q: Math.ceil(a.floor * spare), u: 'م²', d: 'tiles' });
  if (k.wall.startsWith('paint')) want.push({ n: 'صبغ حيطان، سطل 18 لتر', q: litres(a.walls), u: 'سطل', d: 'paint' });
  else if (k.wall) want.push({ n: 'تغليف حيطان', q: Math.ceil(a.walls * spare), u: 'م²', d: 'clad' });
  if (k.ceil === 'ceiling') want.push({ n: 'سقف ثانوي جبس', q: Math.ceil(a.ceil), u: 'م²', d: 'gyps' });
  else if (k.ceil) want.push({ n: 'صبغ سقف، سطل 18 لتر', q: litres(a.ceil), u: 'سطل', d: 'paint' });
  const NAME: Record<string, string> = { floor: 'الأرضية', wall: 'الحيطان', ceil: 'السقف' };
  return (
    <div className="calc">
      <header className="ph1">
        <h1>الحاسبة</h1>
        <p>اكتب قياس الغرفة، واختار الخامات. الكمية تطلع ويا هدر القص، وتنزل بالسلة بضغطة.</p>
      </header>
      <div className="cgrid">
        <figure className="draw">
          <RoomCanvas look={{ room: r, floor: k.floor, wall: k.wall, ceil: k.ceil, paint }} fallback={<Drawing r={r} floor={k.floor} wall={k.wall} paint={paint} />} />
          <figcaption>
            <span>
              الأرضية <b>{fmt(a.floor)}</b> م²
            </span>
            <span>
              الحيطان <b>{fmt(a.walls)}</b> م²
            </span>
            <span className="cost" hidden={bare}>
              <i>المواد </i>
              <Price n={total} />
            </span>
          </figcaption>
        </figure>
        <div className="picks">
          <section className="dims" aria-label="قياس الغرفة">
            {(Object.keys(LIM) as (keyof Room)[]).map((x) => {
              const [t, un, st, lo, hi] = LIM[x];
              return (
                <div key={x}>
                  <span>
                    {t}
                    {un ? <small> {un}</small> : null}
                  </span>
                  <Stepper v={r[x]} step={st} label={t} set={(n) => setR({ ...r, [x]: num(n, lo, hi) })} />
                </div>
              );
            })}
          </section>
          {mat('floor', 'الأرضية', FLOOR)}
          {mat('wall', 'الحيطان', WALL)}
          {k.wall === 'paint_color' ? (
            <fieldset className="tint">
              <legend>لون الصبغ: {PAINT.find(([, c]) => c === paint)?.[0]}</legend>
              <div>
                {PAINT.map(([n, c]) => (
                  <button type="button" key={c} aria-label={n} aria-pressed={c === paint} onClick={() => setPaint(c)} style={{ background: c }} />
                ))}
              </div>
              <p>اكتب اللون بملاحظة المحل من تطلب.</p>
            </fieldset>
          ) : null}
          {mat('ceil', 'السقف', CEIL)}
        </div>
      </div>
      <section className="res" aria-labelledby="rz">
        <h2 id="rz">تحتاج</h2>
        {bare ? (
          <div className="none">
            {want.length ? (
              <>
                <p>ماكو محل ينزّل هالخامات بهالوقت. هاي كمياتها ويا هدر القص، ارسلها والمحلات ترجعلك بأسعارها.</p>
                <dl>
                  {want.map((x) => (
                    <div key={x.n}>
                      <dt>{x.n}</dt>
                      <dd>{qty(x.q, x.u)}</dd>
                    </div>
                  ))}
                </dl>
                <Link className="btn y big" href="/quote/?new=1" onClick={() => ask({ sector: 'home', size: Math.round(a.floor), lines: want })}>
                  اطلب تسعيرة
                </Link>
              </>
            ) : (
              <p>اختار خامة للأرضية أو الحيطان، وتطلع كميتها هنا.</p>
            )}
          </div>
        ) : null}
        <ul hidden={bare}>
          {main.map((x) => {
            const area = x.at.u === 'م²';
            const net = m2(x.key);
            return (
              <li key={x.key} data-k={x.key}>
                <Shot x={x.at} sizes="(max-width: 900px) 34vw, 220px" />
                <div>
                  <small>{NAME[x.key]}</small>
                  <b className="qx">{qty(x.q, x.at.u)}</b>
                  <p>{x.at.n}</p>
                  {area && x.key !== 'ceil' ? (
                    <dl>
                      <div>
                        <dt>المساحة</dt>
                        <dd>{fmt(net)} م²</dd>
                      </div>
                      <div>
                        <dt>هدر القص {u.waste}%</dt>
                        <dd>{fmt(Math.round((x.q - net) * 10) / 10)} م²</dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="nd">{x.need}</p>
                  )}
                  <Price n={x.at.p * x.q} />
                  <small>من {x.at.shop.name}</small>
                  <button type="button" className="btn" onClick={() => put([x], `${qty(x.q, x.at.u)} من ${x.at.n} صارت بالسلة`)}>
                    <Icon n="cart" />
                    أضف {qty(x.q, x.at.u)}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <footer hidden={bare}>
          <p>
            {more.length ? `وياها مواد الشغل: ${more.map((x) => x.why).join('، ')}` : 'المواد كلها'}
            <Price n={total} />
          </p>
          <button type="button" className="btn y big" disabled={!live.length} onClick={() => put(live, `${nItems(live.length)} صارت بالسلة`)}>
            <Icon n="cart" />
            ضيف كل الكميات للسلة
          </button>
          {live.length ? (
            <Link className="lnk" href="/quote/?new=1" onClick={() => ask({ sector: 'home', size: Math.round(a.floor), lines: live.map((x) => ({ n: x.at.n, q: x.q, u: x.at.u, d: x.at.d, i: x.at.id })) })}>
              خلي المحلات تسعّر هالكميات
            </Link>
          ) : null}
        </footer>
      </section>
      <details className="rules" hidden={bare}>
        <summary>أرقام الحساب</summary>
        <p>معدلات شائعة، والشغل يختلف من أسطة لأسطة. عدّلها إذا يعرف أسطتك أدق.</p>
        <div className="dims">
          {RL.map(([x, t, un, lo, hi]) => (
            <div key={x}>
              <span>
                {t} <small>{un}</small>
              </span>
              <Stepper v={u[x]} step={x === 'grout' ? 0.1 : x === 'putty' ? 0.5 : 1} label={t} set={(n) => setU({ ...u, [x]: num(n, lo, hi) })} />
            </div>
          ))}
        </div>
      </details>
      <section className="bill" aria-labelledby="bl" hidden={bare}>
        <h2 id="bl">القائمة كاملة</h2>
        <ul>
          {rows.map((x) => {
            const at = x.offers.find((o) => o.id === shop[x.key]) ?? x.offers[0]!;
            const no = off.has(x.key);
            return (
              <li key={x.key} data-off={no || undefined}>
                <Shot x={at} sizes="120px" />
                <div>
                  <b>{at.n}</b>
                  <small>
                    {x.why}: {x.need}
                  </small>
                  <label>
                    <span className="vh">المحل</span>
                    <select value={at.id} onChange={(e) => setShop({ ...shop, [x.key]: e.target.value })}>
                      {x.offers.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.shop.name}، {fmt(o.p)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <p>
                  <b>{qty(x.q, at.u)}</b>
                </p>
                <Price n={at.p * x.q} />
                <button
                  type="button"
                  className="x"
                  aria-label={no ? `رجّع ${at.n}` : `شيل ${at.n}`}
                  onClick={() => {
                    const s = new Set(off);
                    if (!s.delete(x.key)) s.add(x.key);
                    setOff(s);
                  }}
                >
                  <Icon n={no ? 'plus' : 'x'} />
                </button>
              </li>
            );
          })}
        </ul>
        <footer>
          <p>
            المواد بلا أجور عمل ولا توصيل
            <Price n={total} />
          </p>
          <button type="button" className="btn y big" disabled={!live.length} onClick={() => put(live, `${nItems(live.length)} صارت بالسلة`)}>
            <Icon n="cart" />
            ضيفها كلها للسلة
          </button>
        </footer>
      </section>
    </div>
  );
}
