'use client';
// المنتج: صوره، سعره، مخزونه، قطاعاته، والمحلات اللي تبيعه
import { useEffect, useMemo, useState } from 'react';
import { ABOUT_MAX } from '@/lib/catalog';
import { fmt, nShops } from '@/lib/base';
import { autoSectors, SECTORS, type SectorKey } from '@/lib/config';
import type { DeptKey } from '@/lib/types';
import { can, useAct, useLoad, useMe } from '~/lib/app';
import { DEPT, UNITS, type Product, type ShopRow } from '~/lib/data';
import { db, must, Oops, rpc, wipeFree } from '~/lib/db';
import { ask, Btn, Empty, Field, Num, Seek, Sheet, Switch } from './kit';
import { Photos } from './Photo';
import { gridOf, gridPics, least, packGrid, Variants, type Grid, type Kid } from './Variants';

type Form = Pick<Product, 'name' | 'dept' | 'price' | 'unit' | 'img' | 'photo' | 'photos' | 'height' | 'stock' | 'about' | 'live' | 'sectors'> & { shop: string };
const blank = (shop: string, dept: DeptKey): Form => ({ name: '', dept, price: 0, unit: 'قطعة', img: null, photo: null, photos: [], height: null, stock: null, about: '', live: true, sectors: null, shop });

export function ProductSheet({ p, shop, shops, onClose, saved }: { p: Product | null; shop: string; shops: ShopRow[]; onClose: () => void; saved: () => void }) {
  const me = useMe();
  const boss = can(me, 'catalog');
  const [first] = useState<Form>(() => (p ? { ...p, shop: p.shop_id } : blank(shop, 'decor')));
  const [f, setF] = useState(first);
  const [link, setLink] = useState(false);
  const [busy, run] = useAct();
  const up = (v: Partial<Form>): void => setF((x) => ({ ...x, ...v }));
  /* الألوان والمقاسات: undefined لحد ما توصل من القاعدة، حتى ما ننحفظ فوقها وهي بعدها ما انقرت */
  const [g, setG] = useState<Grid | null | undefined>(p?.kids ? undefined : null);
  const [g0, setG0] = useState<Grid | null>(null);
  const kids = useLoad(async () => (p?.kids ? (must(await db().from('products').select('id,opt,price,stock,photo,live').eq('par', p.id).order('pos').order('id')) as unknown as Kid[]) : null), [p?.id]);
  useEffect(() => {
    if (!kids.d) return;
    const x = gridOf(kids.d);
    setG0(x);
    setG(x);
  }, [kids.d]);
  const moved = g !== undefined && JSON.stringify(g) !== JSON.stringify(g0);
  const dirty = moved || JSON.stringify(f) !== JSON.stringify(first);
  const auto = autoSectors(f.dept);
  const sec = f.sectors ?? auto;
  const family = useLoad(async () => {
    const root = p && (p.src ?? p.id);
    return root && boss ? (must(await db().from('products').select('id,shop_id,price,stock,live').or(`src.eq.${root},id.eq.${root}`)) as unknown as Pick<Product, 'id' | 'shop_id' | 'price' | 'stock' | 'live'>[]) : [];
  }, [p?.id]);
  const save = (): void =>
    void run(async () => {
      if (!f.shop) throw new Oops('اختار المحل اللي يبيعها');
      if (f.name.trim().length < 2) throw new Oops('اكتب اسم المادة');
      const vs = moved ? packGrid(g ?? null) : null;
      const price = g ? least(g) : f.price;
      if (!price || (!g && !f.price)) throw new Oops('اكتب السعر');
      if (!f.img && !f.photo) throw new Oops('المادة تحتاج صورة وحدة على الأقل');
      await rpc('save_product', {
        p: { id: p?.id ?? '', shop: f.shop, n: f.name, d: f.dept, p: Number.isFinite(price) ? price : f.price, u: f.unit, im: f.img, ph: f.photo, h: f.height, st: f.stock, st0: first.stock, ab: f.about, live: f.live, sc: f.sectors, xp: f.photos, ...(vs ? { vs } : {}) },
      });
      const keep = new Set([f.photo, ...f.photos, ...gridPics(g ?? null)]);
      const gone = [first.photo, ...first.photos, ...gridPics(g0)].filter((x) => x && !keep.has(x));
      await wipeFree(gone);
      saved();
      onClose();
    }, p ? 'انحفظت المادة' : 'نزلت المادة بالموقع');
  const drop = async (): Promise<void> => {
    if (!p || !(await ask({ t: `تحذف ${p.name}؟`, say: `${p.kids ? 'تنشال بكل ألوانها ومقاساتها' : 'تنشال'} من الموقع هسه. الطلبات القديمة تبقى مثل ما هي.`, yes: 'احذفها', bad: true }))) return;
    await run(async () => {
      await rpc('drop_products', { ids: [p.id] });
      await wipeFree([p.photo, ...p.photos, ...gridPics(g0)]);
      saved();
      onClose();
    }, 'انحذفت المادة');
  };
  return (
    <Sheet
      title={p ? 'تعديل المادة' : 'مادة جديدة'}
      say={p ? shops.find((s) => s.id === p.shop_id)?.name : undefined}
      onClose={onClose}
      dirty={dirty}
      wide
      foot={
        <>
          <Btn y busy={busy} disabled={!dirty || g === undefined} onClick={save}>
            {p ? 'احفظ' : 'نزّلها بالموقع'}
          </Btn>
          {p ? (
            <Btn className="ghost" busy={busy} onClick={() => void drop()}>
              احذفها
            </Btn>
          ) : null}
        </>
      }
    >
      <div className="cols">
        <Photos
          dir={`shops/${f.shop || shop || 'x'}`}
          img={f.img}
          photo={f.photo}
          photos={f.photos}
          set={(v) => up(v)}
        />
        <div className="form">
          {!p && boss && !shop ? (
            <Field t="المحل">
              <select value={f.shop} onChange={(e) => up({ shop: e.target.value })}>
                <option value="">اختار المحل</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <Field t="الاسم" say="النوع والمقاس واللون: كاشي مطفي 60×60 رمادي">
            <input value={f.name} maxLength={70} onChange={(e) => up({ name: e.target.value })} />
          </Field>
          <div className="two">
            {g === null ? (
              <Field t="السعر">
                <Num v={f.price || null} set={(n) => up({ price: n ?? 0 })} unit="د.ع" />
              </Field>
            ) : (
              <div className="fld">
                <span>السعر</span>
                <p className="calc">{g && Number.isFinite(least(g)) ? `من ${fmt(least(g))} د.ع` : 'من سعر كل لون ومقاس'}</p>
              </div>
            )}
            <Field t="الوحدة">
              <select value={UNITS.includes(f.unit) ? f.unit : ''} onChange={(e) => up({ unit: e.target.value })}>
                {UNITS.includes(f.unit) ? null : <option value="">{f.unit}</option>}
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="two">
            {g === null ? (
              <Field t="الباقي بالمخزن" say="فارغ = ما محدد. صفر = خلصت">
                <Num v={f.stock} set={(n) => up({ stock: n })} dec />
              </Field>
            ) : null}
            <Field t="الارتفاع" say="حتى تنزل بحجمها الصح بغرفة الزبون">
              <Num v={f.height} set={(n) => up({ height: n })} max={600} unit="سم" />
            </Field>
          </div>
          {g === undefined ? <p className="mut">تنقرا الألوان والمقاسات</p> : <Variants g={g} set={setG} base={f.price || null} unit={f.unit} dir={`shops/${f.shop || shop || 'x'}`} />}
          <Field t="القسم">
            <select value={f.dept} onChange={(e) => up({ dept: e.target.value as DeptKey })}>
              {DEPT.map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
          <fieldset className="fld">
            <legend>تطلع بقطاع</legend>
            <div className="seg wrap">
              {SECTORS.map((s) => (
                <button
                  type="button"
                  key={s.k}
                  aria-pressed={sec.includes(s.k)}
                  onClick={() => {
                    const n = sec.includes(s.k) ? sec.filter((x) => x !== s.k) : [...sec, s.k];
                    if (!n.length) return;
                    up({ sectors: n.length === auto.length && n.every((x) => auto.includes(x)) ? null : (n as SectorKey[]) });
                  }}
                >
                  {s.n}
                </button>
              ))}
            </div>
            <small>{f.sectors ? 'اخترتها إنت' : 'حسب القسم'}</small>
          </fieldset>
          <Field t="الوصف" say={`${fmt(f.about.length)} من ${ABOUT_MAX}. اكتب الخامة، وين تنفع، وشنو يجي وياها. فارغ = ينعرض وصف الصورة من المكتبة`}>
            <textarea rows={4} maxLength={ABOUT_MAX} value={f.about} onChange={(e) => up({ about: e.target.value })} />
          </Field>
          <div className="fld" data-row>
            <span>تطلع بالموقع</span>
            <Switch on={f.live} set={(v) => up({ live: v })} label="تطلع بالموقع" />
          </div>
          {p && boss ? (
            <section className="sec">
              <header>
                <h3>المحلات اللي تبيعها</h3>
                <button type="button" className="tx" onClick={() => setLink(true)}>
                  اربطها بمحل ثاني
                </button>
              </header>
              <ul className="its">
                {(family.d?.length ? family.d : [{ id: p.id, shop_id: p.shop_id, price: p.price, stock: p.stock, live: p.live }]).map((x) => (
                  <li key={x.id}>
                    <div>
                      <b>{shops.find((s) => s.id === x.shop_id)?.name ?? x.shop_id}</b>
                      <small>{x.live ? (x.stock == null ? 'المخزون ما محدد' : x.stock ? `باقي ${fmt(x.stock)}` : 'خلصت') : 'مخفية'}</small>
                    </div>
                    <span className="amt">{fmt(x.price)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
      {link && p ? <LinkSheet p={p} shops={shops} has={new Set([p.shop_id, ...(family.d ?? []).map((x) => x.shop_id)])} onClose={() => setLink(false)} done={() => { family.again(); saved(); }} /> : null}
    </Sheet>
  );
}
/** نفس المادة بأكثر من محل: كل محل بسعره ومخزونه، والطلب يوصل لصاحبها */
function LinkSheet({ p, shops, has, onClose, done }: { p: Product; shops: ShopRow[]; has: Set<string>; onClose: () => void; done: () => void }) {
  const [on, setOn] = useState<Record<string, { p: number | null; st: number | null }>>({});
  const [q, setQ] = useState('');
  const [busy, run] = useAct();
  const l = useMemo(() => shops.filter((s) => !has.has(s.id) && s.name.includes(q.trim())), [shops, has, q]);
  const ids = Object.keys(on);
  return (
    <Sheet
      title="اربطها بمحلات"
      say={p.name}
      onClose={onClose}
      dirty={!!ids.length}
      foot={
        <Btn
          y
          busy={busy}
          disabled={!ids.length}
          onClick={() =>
            void run(async () => {
              await rpc('link_product', { pid: p.id, shops: ids.map((id) => ({ id, p: on[id]!.p ?? p.price, st: on[id]!.st })) });
              done();
              onClose();
            }, `انربطت بـ${nShops(ids.length)}`)
          }
        >
          {ids.length ? `اربطها بـ${nShops(ids.length)}` : 'اختار محل'}
        </Btn>
      }
    >
      <p className="mut">كل محل ياخذ نسخته: يغيّر سعره ومخزونه بكيفه، والطلب والإشعار يوصلون للمحل اللي الزبون اشترى منه.{p.kids ? ' الألوان والمقاسات تروح وياها بنفس أسعارها.' : ''}</p>
      {shops.length > 12 ? <Seek v={q} set={setQ} ph="اسم المحل" /> : null}
      {l.length ? (
        <ul className="lnk">
          {l.map((s) => {
            const x = on[s.id];
            return (
              <li key={s.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!x}
                    onChange={(e) =>
                      setOn((o) => {
                        const n = { ...o };
                        if (e.target.checked) n[s.id] = { p: p.price, st: null };
                        else delete n[s.id];
                        return n;
                      })
                    }
                  />
                  <b>{s.name}</b>
                </label>
                {x && !p.kids ? (
                  <div className="two">
                    <Field t="سعره">
                      <Num v={x.p} set={(n) => setOn((o) => ({ ...o, [s.id]: { ...x, p: n } }))} unit="د.ع" />
                    </Field>
                    <Field t="مخزونه">
                      <Num v={x.st} set={(n) => setOn((o) => ({ ...o, [s.id]: { ...x, st: n } }))} dec ph="ما محدد" />
                    </Field>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty t="كل المحلات تبيعها قبل" />
      )}
    </Sheet>
  );
}
