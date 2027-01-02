'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { fmt, nItems } from '@/lib/base';
import { DEPTS } from '@/lib/catalog';
import { autoSectors, SECTORS, type SectorKey } from '@/lib/config';
import type { DeptKey } from '@/lib/types';
import { can, useAct, useApp, useLate, useLoad, useMe } from '~/lib/app';
import { bday, excel, DEPT, PCOLS, shops, term, type Product, type ShopRow } from '~/lib/data';
import { db, must, rpc, wipeFree } from '~/lib/db';
import { ask, Btn, Empty, Field, Head, Num, Pager, Seek, Seg, Sheet, Switch, Wait } from './kit';
import { Thumb, useUpload } from './Photo';
import { Icon } from './Icon';
import { Labels } from './Poster';
import { ProductSheet } from './Product';

const SIZE = 50;
type Tab = 'all' | 'low' | 'out' | 'off' | 'pic';
export function Products() {
  const me = useMe();
  const boss = can(me, 'catalog');
  const { v } = useApp();
  const sp = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>((sp.get('t') as Tab) || 'all');
  const [q, setQ] = useState('');
  const [shop, setShop] = useState(me.shop?.id ?? sp.get('shop') ?? '');
  const [dept, setDept] = useState<'' | DeptKey>('');
  const [sec, setSec] = useState<'' | SectorKey>('');
  const [at, setAt] = useState(0);
  const [sel, setSel] = useState<Map<string, Product>>(new Map());
  const [bulk, setBulk] = useState(false);
  const [busy, run] = useAct();
  const s = useLate(term(q));
  const sl = useLoad(shops, [v.shops]);
  const make = (f: number, t: number, flat = false) => {
    let r = db().from('products').select(PCOLS, { count: 'exact' }).order('shop_id').order('pos').order('id').range(f, t);
    if (shop) r = r.eq('shop_id', shop);
    if (dept) r = r.eq('dept', dept);
    /* القطاع: اللي مكتوب عليها، أو اللي قسمها ينتمي له */
    if (sec) r = r.or(`sectors.cs.{${sec}},and(sectors.is.null,dept.in.(${DEPT.filter(([d]) => autoSectors(d).includes(sec)).map(([d]) => d)}))`);
    if (s) for (const w of s.split(/\s+/)) r = r.ilike('name', `%${w}%`);
    /* بالقليلة والخلصانة كل لون ومقاس سطر، لأن هو اللي يخلص. بالباقي المادة مرة وحدة */
    r = (flat && tab !== 'pic') || tab === 'low' || tab === 'out' ? r.eq('kids', 0) : r.is('par', null);
    if (tab === 'low') r = r.gt('stock', 0).lte('stock', 3);
    if (tab === 'out') r = r.eq('stock', 0);
    if (tab === 'off') r = r.eq('live', false);
    if (tab === 'pic') r = r.is('img', null).is('photo', null);
    return r;
  };
  const l = useLoad(async () => {
    const r = await make(at * SIZE, at * SIZE + SIZE - 1);
    if (r.error) throw r.error;
    return { n: r.count ?? 0, rows: r.data as unknown as Product[] };
  }, [tab, s, shop, dept, sec, at, v.products]);
  /* بلا صورة = مخفية. ينعد بس حتى يطلع التبويب إذا بيه شي */
  const bare = useLoad(async () => {
    let r = db().from('products').select('id', { count: 'exact', head: true }).is('par', null).is('img', null).is('photo', null);
    if (shop) r = r.eq('shop_id', shop);
    return (await r).count ?? 0;
  }, [shop, v.products, l.d]);
  const up = useUpload('');
  const snap = (p: Product): void =>
    up.pick(
      false,
      ([ph]) =>
        ph &&
        void run(async () => {
          await rpc('save_product', { p: { id: p.id, ph, live: true } });
          l.again();
        }, `${p.name} صارت بالموقع`),
      `shops/${p.shop_id}`,
    );
  const id = sp.get('id');
  const one = useLoad(async () => {
    const get = async (x: string): Promise<Product | null> => must(await db().from('products').select(PCOLS).eq('id', x).maybeSingle()) as unknown as Product | null;
    const p = id && id !== 'new' ? await get(id) : null;
    /* إشعار «خلصت» يوصل على اللون نفسه، والتعديل يصير من المادة */
    return { id, p: p?.par ? await get(p.par) : p };
  }, [id]);
  const show = (x: string | null): void => router.replace(x ? `/products/?id=${x}` : '/products/', { scroll: false });
  const reset = <T,>(f: (x: T) => void) => (x: T): void => {
    setAt(0);
    f(x);
  };
  useEffect(() => setSel(new Map()), [tab, s, shop, dept, sec]);
  const flip = (p: Product): void =>
    void run(async () => {
      await rpc('set_products', { ids: [p.id], v: { live: !p.live } });
      l.again();
    }, p.live ? 'انخفت من الموقع' : 'رجعت بالموقع');
  const down = (): void =>
    void run(async () => {
      const rows: Product[] = [];
      for (let i = 0; i < 20000; i += 1000) {
        const r = await make(i, i + 999, true);
        if (r.error) throw r.error;
        rows.push(...(r.data as unknown as Product[]));
        if (r.data.length < 1000) break;
      }
      const nm = new Map(sl.d?.map((x) => [x.id, x.name]));
      await excel(`products-${bday()}`, 'المنتجات', [['الاسم', 'المحل', 'القسم', 'السعر', 'الوحدة', 'المخزون', 'انباعت', 'بالموقع', 'كود المول (لا تغيّره)'], ...rows.map((p) => [p.name, nm.get(p.shop_id) ?? '', DEPTS[p.dept] ?? '', p.price, p.unit, p.stock ?? '', p.sold, p.live ? 'إي' : 'مخفية', p.id])]);
    });
  const list = sl.d ?? [];
  const page = l.d?.rows ?? [];
  const allOn = page.length > 0 && page.every((p) => sel.has(p.id));
  return (
    <>
      <Head t="المنتجات" say={me.n.products ? `${nItems(me.n.products)}${me.n.hidden ? `، منها ${fmt(me.n.hidden)} مخفية` : ''}` : undefined}>
        <Btn i="save" className="ghost" busy={busy} onClick={down}>
          نزّلها إكسل
        </Btn>
        <Link className="btn ghost" href={shop && boss ? `/import/?shop=${shop}` : '/import/'}>
          <Icon n="up" />
          ارفع من إكسل
        </Link>
        <Btn y i="plus" onClick={() => show('new')}>
          مادة جديدة
        </Btn>
      </Head>
      <Seg
        l={[
          ['all', 'الكل'],
          ...(bare.d || tab === 'pic' ? [['pic', 'بلا صورة', bare.d ?? 0] as const] : []),
          ['low', 'قليلة'],
          ['out', 'خلصت'],
          ['off', 'مخفية'],
        ]}
        v={tab}
        set={reset(setTab)}
        label="الحالة"
      />
      <div className="tools">
        <Seek v={q} set={reset(setQ)} ph="اسم المادة" />
        {boss ? (
          <select aria-label="المحل" value={shop} onChange={(e) => reset(setShop)(e.target.value)}>
            <option value="">كل المحلات</option>
            {list.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        ) : null}
        <select aria-label="القسم" value={dept} onChange={(e) => reset(setDept)(e.target.value as DeptKey)}>
          <option value="">كل الأقسام</option>
          {DEPT.map(([k, n]) => (
            <option key={k} value={k}>
              {n}
            </option>
          ))}
        </select>
        <select aria-label="القطاع" value={sec} onChange={(e) => reset(setSec)(e.target.value as SectorKey)}>
          <option value="">كل القطاعات</option>
          {SECTORS.map((x) => (
            <option key={x.k} value={x.k}>
              {x.n}
            </option>
          ))}
        </select>
      </div>
      <Wait q={l}>
        {(d) =>
          d.rows.length ? (
            <>
              <div className="tbl" data-k="products">
                <table>
                  <thead>
                    <tr>
                      <th scope="col" className="ck">
                        <input
                          type="checkbox"
                          id="ckall"
                          aria-label="حدد كل المواد بهالصفحة"
                          checked={allOn}
                          onChange={() =>
                            setSel((m) => {
                              const n = new Map(m);
                              for (const p of d.rows) if (allOn) n.delete(p.id);
                                else n.set(p.id, p);
                              return n;
                            })
                          }
                        />
                        <label htmlFor="ckall">حدد الكل</label>
                      </th>
                      <th scope="col">المادة</th>
                      <th scope="col">السعر</th>
                      <th scope="col">المخزون</th>
                      <th scope="col">بالموقع</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.rows.map((p) => (
                      <tr key={p.id} data-on={sel.has(p.id) || undefined} data-off={(!p.live && !!(p.img || p.photo || p.par)) || undefined}>
                        <td className="ck">
                          <input
                            type="checkbox"
                            aria-label={`حدد ${p.name}`}
                            checked={sel.has(p.id)}
                            onChange={() =>
                              setSel((m) => {
                                const n = new Map(m);
                                if (!n.delete(p.id)) n.set(p.id, p);
                                return n;
                              })
                            }
                          />
                        </td>
                        <th scope="row" className="pic">
                          {p.img || p.photo || p.par ? (
                            <Thumb x={p} />
                          ) : (
                            <button type="button" className="th nil" disabled={busy || up.busy} aria-label={`صوّر ${p.name}`} onClick={() => snap(p)}>
                              <Icon n="cam" />
                            </button>
                          )}
                          <span>
                            <button type="button" className="cover" onClick={() => show(p.par ?? p.id)}>
                              {p.name}
                            </button>
                            <small>
                              {boss ? `${list.find((x) => x.id === p.shop_id)?.name ?? ''}، ` : ''}
                              {DEPTS[p.dept]}
                              {p.src ? '، مربوطة' : ''}
                              {p.kids ? `، ${fmt(p.kids)} لون ومقاس` : ''}
                            </small>
                          </span>
                        </th>
                        <td>
                          {p.kids ? 'من ' : ''}
                          {fmt(p.price)}
                          <small>{p.unit}</small>
                        </td>
                        <td>{p.stock == null ? <small>ما محدد</small> : p.stock === 0 ? <span className="tag" data-s="cancel">خلصت</span> : p.stock <= 3 ? <span className="tag" data-s="new">باقي {fmt(p.stock)}</span> : fmt(p.stock)}</td>
                        <td>
                          {p.img || p.photo || p.par ? (
                            <Switch on={p.live} set={() => flip(p)} busy={busy} label={`${p.name} بالموقع`} />
                          ) : (
                            <button type="button" className="tx do" disabled={busy || up.busy} onClick={() => snap(p)}>
                              صوّرها
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager n={d.n} at={at} size={SIZE} set={setAt} />
            </>
          ) : (
            <Empty t={s || dept || sec ? 'ماكو مادة بهذا البحث' : tab === 'all' ? 'بعد ماكو منتجات' : tab === 'pic' ? 'كل المواد عندها صورة' : 'ماكو، كلشي تمام'}>
              {tab === 'all' && !s && !dept && !sec ? (
                <div className="row">
                  <Link className="btn y" href={shop && boss ? `/import/?shop=${shop}` : '/import/'}>
                    ارفعها كلها من إكسل
                  </Link>
                  <Btn className="ghost" onClick={() => show('new')}>
                    مادة مادة
                  </Btn>
                </div>
              ) : null}
            </Empty>
          )
        }
      </Wait>
      {sel.size ? (
        <div className="pick" role="region" aria-label="المحددة">
          <b>{nItems(sel.size)}</b>
          <Btn y className="sm" onClick={() => setBulk(true)}>
            غيّرها سوية
          </Btn>
          <button type="button" className="tx" onClick={() => setSel(new Map())}>
            ألغي التحديد
          </button>
        </div>
      ) : null}
      {up.input}
      {bulk ? <Bulk l={[...sel.values()]} shops={list} boss={boss} onClose={() => setBulk(false)} done={() => { setSel(new Map()); setBulk(false); l.again(); }} /> : null}
      {id === 'new' && sl.d ? <ProductSheet p={null} shop={me.shop?.id ?? shop} shops={list} onClose={() => show(null)} saved={l.again} /> : null}
      {id && id !== 'new' && one.d?.id === id && one.d.p && sl.d ? <ProductSheet key={`${id}${one.d.p.kids}`} p={one.d.p} shop={one.d.p.shop_id} shops={list} onClose={() => show(null)} saved={() => { l.again(); one.again(); }} /> : null}
    </>
  );
}
/** نفس التغيير على كل المحدد */
function Bulk({ l, shops, boss, onClose, done }: { l: Product[]; shops: ShopRow[]; boss: boolean; onClose: () => void; done: () => void }) {
  const [dept, setDept] = useState('');
  const [secs, setSecs] = useState<SectorKey[]>([]);
  const [dir, setDir] = useState<'up' | 'down'>('down');
  const [pct, setPct] = useState<number | null>(null);
  const [to, setTo] = useState('');
  const [tags, setTags] = useState(false);
  const seen = useMemo(() => l.filter((p) => p.live), [l]);
  const [busy, run] = useAct();
  const ids = l.map((p) => p.id);
  const many = (f: (part: string[]) => Promise<unknown>, t: string): void =>
    void run(async () => {
      for (let i = 0; i < ids.length; i += 500) await f(ids.slice(i, i + 500));
      done();
    }, t);
  const setv = (v: Record<string, unknown>, t: string): void => many((p) => rpc('set_products', { ids: p, v }), t);
  return (
    <Sheet title={`${nItems(l.length)} محددة`} say="كل زر يتنفذ وحده" onClose={onClose}>
      <section className="sec">
        <h3>الظهور</h3>
        <div className="row">
          <Btn i="eye" className="ghost" busy={busy} onClick={() => setv({ live: true }, 'صارت كلها بالموقع')}>
            أظهرها
          </Btn>
          <Btn i="off" className="ghost" busy={busy} onClick={() => setv({ live: false }, 'انخفت كلها')}>
            اخفيها
          </Btn>
          <Btn className="ghost" busy={busy} onClick={() => setv({ st: 0 }, 'صارت خلصانة')}>
            خلصت
          </Btn>
        </div>
      </section>
      <section className="sec">
        <h3>السعر</h3>
        <div className="row end">
          <Seg
            l={[
              ['down', 'نزّل'],
              ['up', 'صعّد'],
            ]}
            v={dir}
            set={setDir}
            label="الاتجاه"
          />
          <Num v={pct} set={setPct} max={dir === 'down' ? 90 : 300} unit="%" label="النسبة" />
          <Btn
            busy={busy}
            disabled={!pct}
            onClick={async () => {
              if (await ask({ t: `${dir === 'down' ? 'تنزّل' : 'تصعّد'} السعر ${pct}% على ${nItems(l.length)}؟`, say: `مثلاً ${l[0]!.name}: من ${fmt(l[0]!.price)} إلى ${fmt(Math.max(250, Math.round((l[0]!.price * (100 + (dir === 'down' ? -pct! : pct!))) / 100 / 250) * 250))} د.ع`, yes: 'غيّر الأسعار' })) setv({ pct: dir === 'down' ? -pct! : pct }, 'تغيّرت الأسعار');
            }}
          >
            غيّر السعر
          </Btn>
        </div>
        <small className="mut">السعر يتقرّب لأقرب 250 دينار، ويمشي على كل الألوان والمقاسات. شارة الخصم بالموقع تطلع وحدها بس إذا السعر القديم بقى أسبوع.</small>
      </section>
      <section className="sec">
        <Field t="القسم">
          <select value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="">اختار قسم</option>
            {DEPT.map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
          </select>
        </Field>
        <Btn className="sm" busy={busy} disabled={!dept} onClick={() => setv({ d: dept }, 'انتقلت للقسم')}>
          انقلها للقسم
        </Btn>
      </section>
      <section className="sec">
        <h3>القطاع</h3>
        <div className="row">
          <div className="seg wrap">
            {SECTORS.map((s) => (
              <button type="button" key={s.k} aria-pressed={secs.includes(s.k)} onClick={() => setSecs(secs.includes(s.k) ? secs.filter((x) => x !== s.k) : [...secs, s.k])}>
                {s.n}
              </button>
            ))}
          </div>
          <Btn className="sm" busy={busy} onClick={() => setv({ sc: secs }, secs.length ? 'تحدد القطاع' : 'رجع القطاع حسب القسم')}>
            {secs.length ? 'حدد القطاع' : 'رجّعه حسب القسم'}
          </Btn>
        </div>
      </section>
      <section className="sec">
        <h3>ملصقات للرف</h3>
        <p className="mut">اسم المادة وسعرها وباركود يفتح صفحتها بالموقع، بصورها وتقييماتها.</p>
        <Btn className="sm" disabled={!seen.length} onClick={() => setTags(true)}>
          جهّز الملصقات
        </Btn>
        {seen.length < l.length ? <small className="mut">المخفي من الموقع ما ينطبع إله ملصق، لأن كوده ما يفتح.</small> : null}
      </section>
      {tags ? <Labels l={seen} onClose={() => setTags(false)} /> : null}
      {boss ? (
        <section className="sec">
          <Field t="المحل" say="تنتقل المادة نفسها ويا تقييماتها. إذا تريدها عند الاثنين، افتح المادة واربطها.">
            <select value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="">اختار محل</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Btn className="sm" busy={busy} disabled={!to} onClick={() => many((p) => rpc('move_products', { ids: p, sid: to }), 'انتقلت للمحل')}>
            انقلها للمحل
          </Btn>
        </section>
      ) : null}
      <section className="sec">
        <Btn
          className="red"
          i="trash"
          busy={busy}
          onClick={async () => {
            if (await ask({ t: `تحذف ${nItems(l.length)}؟`, say: 'تنشال من الموقع هسه وما ترجع. إذا بس تريد توقفها، اخفيها.', yes: 'احذفها كلها', bad: true })) {
              many(async (part) => {
                const own = must(await db().from('products').select('photo').in('par', part).not('photo', 'is', null)) as { photo: string }[];
                await rpc('drop_products', { ids: part });
                await wipeFree([...l.filter((x) => part.includes(x.id)).flatMap((x) => [x.photo, ...x.photos]), ...own.map((x) => x.photo)]);
              }, 'انحذفت');
            }
          }}
        >
          احذفها كلها
        </Btn>
      </section>
    </Sheet>
  );
}
