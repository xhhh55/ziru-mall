'use client';
// البضاعة من إكسل: نقرا الملف مثل ما هو، نراوي كلشي، وما ينزل شي قبل ما يوافق
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { asset, fmt, nItems } from '@/lib/base';
import { DEPTS } from '@/lib/catalog';
import type { DeptKey } from '@/lib/types';
import { can, fail, useLoad, useMe } from '~/lib/app';
import { bday, DEPT, PCOLS, save as down, shops, UNITS, type Product } from '~/lib/data';
import { db, must, Oops, rpc, shrink, upload, wipe, wipeFree } from '~/lib/db';
import { CODE, currency, diff, KEYS, layout, lines, match, type Cols, type Key, type Line, type State, type Unit } from '~/lib/grid';
import { book, read, table, type Tab } from '~/lib/sheet';
import { Btn, Empty, Field, Head, Num, Pager, Seg, Switch, Wait } from './kit';
import { picUrl } from './Photo';
import { Icon } from './Icon';

const SIZE = 50;
const HEAD = ['اسم المادة', 'القسم', 'السعر', 'الوحدة', 'المخزون', 'الوصف', 'الارتفاع بالسنتيمتر', 'اسم ملف الصورة'];
const OURS = ['مثال', 'الأقسام'];
const SAY: Record<State, string> = { new: 'جديدة', edit: 'تتحدّث', same: 'نفسها', price: 'بلا سعر', dept: 'بلا قسم', twin: 'اسمها مكرر بالمحل', dup: 'مكررة بالملف', name: 'بلا اسم', kids: 'إلها ألوان، السعر بسطر كل لون' };
const TONE: Partial<Record<State, string>> = { new: 'done', edit: 'new', price: 'cancel', dept: 'cancel', twin: 'cancel', dup: 'cancel', name: 'cancel', kids: 'cancel' };
const NAME: Record<string, string> = { p: 'السعر', st: 'المخزون', d: 'القسم', u: 'الوحدة', n: 'الاسم', ab: 'الوصف', h: 'الارتفاع' };
type View = 'all' | 'new' | 'edit' | 'same' | 'bad';
const isBad = (s: State): boolean => !['new', 'edit', 'same'].includes(s);

export async function stock(shop: string): Promise<Product[]> {
  const out: Product[] = [];
  for (let i = 0; i < 4000; i += 1000) {
    const r = must(await db().from('products').select(PCOLS).eq('shop_id', shop).order('pos').order('id').range(i, i + 999)) as unknown as Product[];
    out.push(...r);
    if (r.length < 1000) break;
  }
  return out;
}
export const productRows = (l: Product[]): (string | number | null)[][] => [
  [...HEAD.slice(0, 7), `${CODE} (لا تغيّره)`],
  ...l.filter((p) => !p.kids).map((p) => [p.name, DEPTS[p.dept], p.price, p.unit, p.stock, p.about, p.height, p.id]),
];
function template(): void {
  const d = DEPT.map(([, n]) => [n, '']);
  UNITS.forEach((u, i) => d[i] && (d[i]![1] = u));
  down(
    'ziru-template.xlsx',
    book([
      { n: 'البضاعة', rows: [HEAD], pick: [{ c: 1, from: `'الأقسام'!$A$2:$A$${DEPT.length + 1}` }, { c: 3, from: `'الأقسام'!$B$2:$B$${UNITS.length + 1}` }] },
      { n: 'مثال', rows: [HEAD, ['بورسلين مطفي 60×60 رمادي', DEPTS.tiles, 14000, 'م²', 250, 'ما ينزلق، ينفع للحمام والمطبخ', null, 'gray60.jpg'], ['كرسي مكتب شبكي', DEPTS.office, 145000, 'قطعة', 12, '', 118, '']] },
      { n: 'الأقسام', rows: [['القسم', 'الوحدة'], ...d] },
    ]),
  );
}

interface Src {
  name: string;
  tabs: Tab[];
}
export function Import() {
  const me = useMe();
  const boss = can(me, 'catalog');
  const sp = useSearchParams();
  const [shop, setShop] = useState(me.shop?.id ?? sp.get('shop') ?? '');
  const [src, setSrc] = useState<Src | null>(null);
  const [busy, setBusy] = useState(false);
  const [paste, setPaste] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [over, setOver] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const sl = useLoad(async () => (boss ? shops() : []), [boss]);
  const old = useLoad(async () => (shop ? stock(shop) : []), [shop]);
  const name = me.shop?.name ?? sl.d?.find((s) => s.id === shop)?.name ?? '';
  const open = async (l: File[]): Promise<void> => {
    const pics = l.filter((f) => f.type.startsWith('image/'));
    const f = l.find((x) => !x.type.startsWith('image/'));
    if (pics.length) setFiles((x) => [...x, ...pics]);
    if (!f) {
      if (l.length) fail(new Oops('هاي صور بس. اختار ملف البضاعة أول'));
      return;
    }
    setBusy(true);
    try {
      const tabs = (await read(f)).filter((t) => !OURS.includes(t.n) && t.rows.length > 0);
      if (!tabs.some((t) => t.rows.length > (layout(t.rows).at || 0))) throw new Oops('الملف ما بيه ولا مادة');
      setSrc({ name: f.name, tabs });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  const list = (): void => {
    const rows = table(paste);
    if (!rows.length) return;
    setSrc({ name: 'القائمة الملصوقة', tabs: [{ n: '', rows, pics: new Map() }] });
  };
  return (
    <>
      <Head t="البضاعة من إكسل" say={src ? undefined : 'ملفك مثل ما هو. نفهم أعمدته ونراويك كل مادة قبل ما تنزل.'} />
      {boss ? (
        <div className="tools">
          <select aria-label="المحل" value={shop} onChange={(e) => setShop(e.target.value)}>
            <option value="">لأي محل؟</option>
            {sl.d?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      {!shop ? (
        <Empty t="اختار المحل أول" say="البضاعة تنزل باسمه، وهو يكدر يعدلها من لوحته." />
      ) : !src ? (
        <>
          <div className="imp">
            <section
              data-over={over || undefined}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                void open([...e.dataTransfer.files]);
              }}
            >
              <h2>ملف إكسل</h2>
              <p>أي ترتيب أعمدة، وويا الصور إذا ملصوقة بيه. لحد 2000 مادة.</p>
              <Btn y i="up" busy={busy} onClick={() => ref.current!.click()}>
                {busy ? 'يقرا الملف' : 'اختار الملف'}
              </Btn>
              <input
                ref={ref}
                type="file"
                hidden
                multiple
                accept=".xlsx,.xlsm,.xls,.csv,.tsv,.txt,image/*"
                onChange={(e) => {
                  const l = [...(e.target.files ?? [])];
                  e.target.value = '';
                  if (l.length) void open(l);
                }}
              />
            </section>
            <section>
              <h2>أو الصق القائمة</h2>
              <textarea rows={5} value={paste} aria-label="القائمة" placeholder={'بورسلين 60×60 مطفي - 14,000\nلاصق كاشي 25 كغم - 7,000'} onChange={(e) => setPaste(e.target.value)} />
              <Btn disabled={!paste.trim()} onClick={list}>
                اقراها
              </Btn>
            </section>
          </div>
          <div className="row imx">
            <button type="button" className="tx" onClick={template}>
              نزّل قالب فارغ
            </button>
            {old.d?.length ? (
              <button type="button" className="tx" onClick={() => down(`products-${bday()}.xlsx`, book([{ n: 'البضاعة', rows: productRows(old.d!) }]))}>
                نزّل بضاعة {me.shop ? 'محلك' : name} الحالية، غيّر أسعارها، وارفعها من هنا
              </button>
            ) : null}
          </div>
        </>
      ) : (
        <Wait q={old}>{(o) => <Check key={shop} src={src} old={o} shop={shop} files={files} setFiles={setFiles} back={() => { setSrc(null); setFiles([]); old.again(); }} />}</Wait>
      )}
    </>
  );
}

interface Done {
  add: number;
  edit: number;
  hid: number;
  bad: string[];
  pics: number;
}
function Check({ src, old, shop, files, setFiles, back }: { src: Src; old: Product[]; shop: string; files: File[]; setFiles: (f: (l: File[]) => File[]) => void; back: () => void }) {
  const [tab, setTab] = useState(() => Math.max(0, src.tabs.findIndex((t) => { const l = layout(t.rows); return l.cols.n !== undefined && l.cols.p !== undefined; })));
  const t = src.tabs[tab]!;
  const auto = useMemo(() => layout(t.rows), [t]);
  const [mine, setMine] = useState<Cols | null>(null);
  const cols = mine ?? auto.cols;
  const one = cols.p === undefined;
  const cur = useMemo(() => (one ? currency(lines(t.rows, auto.at, cols, { unit: 'iqd', hundred: null, old: [], edit: new Map() }).map((l) => l.raw)) : currency(t.rows.slice(auto.at).map((r) => r[cols.p!] ?? ''))), [t, auto, cols, one]);
  const [pick, setPick] = useState<Unit | null>(null);
  const [hundred, setHundred] = useState<number | null>(null);
  const [edit, setEdit] = useState(() => new Map<number, { p?: number | null; d?: DeptKey }>());
  const [skip, setSkip] = useState(() => new Set<number>());
  const [swap, setSwap] = useState(false);
  const [view, setView] = useState<View>('all');
  const [at, setAt] = useState(0);
  const [go, setGo] = useState<{ n: number; of: number; t: string } | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [sent] = useState(() => new Map<number, string>());
  const ref = useRef<HTMLInputElement>(null);
  const unit = pick ?? cur;
  const wait = unit === null || (unit === 'usd' && !hundred);
  const l = useMemo(() => lines(t.rows, auto.at, cols, { unit: unit ?? 'iqd', hundred, wait, old, edit }), [t, auto, cols, unit, hundred, wait, old, edit]);
  const byName = useMemo(() => match(l, files), [l, files]);
  const pic = (x: Line): Blob | undefined => byName.get(x.k) ?? t.pics.get(x.k);
  const has = (x: Line): boolean => !!x.hit && !!(x.hit.par || x.hit.img || x.hit.photo);
  /** صورة ترتفع لهالمادة هسه */
  const use = (x: Line): Blob | undefined => (has(x) && !swap ? undefined : pic(x));
  const live = (x: Line): boolean => !skip.has(x.k) && !isBad(x.s) && (x.s !== 'same' || !!use(x));
  const n = { new: 0, edit: 0, same: 0, bad: 0 };
  for (const x of l) n[isBad(x.s) ? 'bad' : (x.s as 'new')]++;
  const todo = l.filter(live);
  const fresh = todo.filter((x) => x.s === 'new').length;
  const hid = todo.filter((x) => !has(x) && !pic(x)).length;
  const shown = l.filter((x) => view === 'all' || (view === 'bad' ? isBad(x.s) : x.s === view));
  const page = shown.slice(at * SIZE, at * SIZE + SIZE);
  const lost = l.filter((x) => x.s === 'dept').length;
  const pics = l.filter((x) => pic(x)).length;
  const swaps = l.filter((x) => has(x) && pic(x)).length;
  useEffect(() => setAt(0), [view, tab]);
  useEffect(() => {
    if (!go) return;
    const f = (e: BeforeUnloadEvent): void => e.preventDefault();
    addEventListener('beforeunload', f);
    return () => removeEventListener('beforeunload', f);
  }, [go]);
  const put = (k: number, v: { p?: number | null; d?: DeptKey }): void => setEdit((m) => new Map(m).set(k, { ...m.get(k), ...v }));
  const heads = auto.at ? t.rows[auto.at - 1]! : [];
  const wide = Math.max(...t.rows.slice(0, 60).map((r) => r.length));

  async function send(): Promise<void> {
    const r: Done = { add: 0, edit: 0, hid: 0, bad: [], pics: 0 };
    const up = todo.filter((x) => use(x) && !sent.has(x.k));
    const of = todo.length + up.length;
    let k = 0;
    const step = (s: string, by = 1): void => setGo({ n: (k += by), of, t: s });
    step('', 0);
    try {
      /* أربع صور سوية: وحدة وحدة بطيء، وكلها سوية يخنگ نت الموبايل */
      const q = [...up];
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          for (let x = q.shift(); x; x = q.shift()) {
            let b: Blob | null = null;
            try {
              b = await shrink(use(x)!, 1400);
            } catch {
              r.pics++;
            }
            if (b) sent.set(x.k, await upload(`shops/${shop}`, b));
            step('ترتفع الصور');
          }
        }),
      );
      const gone: string[] = [];
      for (let i = 0; i < todo.length; i += 100) {
        const part = todo.slice(i, i + 100);
        const res = await rpc<{ s: string; id: string | null }[]>('import_products', {
          sid: shop,
          l: part.map((x) => ({
            ...(x.hit ? { id: x.hit.id, ...diff(x, cols) } : { n: x.n, d: x.d, p: x.p, u: x.u, ...(x.st !== null ? { st: x.st } : {}), ...(x.h ? { h: x.h } : {}), ...(x.ab ? { ab: x.ab } : {}) }),
            ...(sent.has(x.k) ? { ph: sent.get(x.k) } : {}),
          })),
        });
        res.forEach((o, j) => {
          const x = part[j]!;
          if (o.s === 'new') r.add++;
          else if (o.s === 'edit') r.edit++;
          else if (o.s !== 'same') {
            r.bad.push(x.n);
            if (sent.has(x.k)) gone.push(sent.get(x.k)!);
          }
          if ((o.s === 'new' || o.s === 'edit') && !has(x) && !sent.has(x.k)) r.hid++;
          if (o.s === 'edit' && sent.has(x.k) && x.hit?.photo) void wipeFree([x.hit.photo]);
        });
        step('تنزل المواد', part.length);
      }
      if (gone.length) void wipe(gone);
      setDone(r);
    } catch (e) {
      fail(e);
    } finally {
      setGo(null);
    }
  }

  if (done)
    return (
      <div className="imd" role="status">
        <h2>{done.add || done.edit ? [done.add ? `نزلت ${nItems(done.add)}` : '', done.edit ? `${done.add ? 'و' : ''}تحدّثت ${nItems(done.edit)}` : ''].filter(Boolean).join('، ') : 'ما تغيّر شي'}</h2>
        {done.hid ? <p>{nItems(done.hid)} مخفية من الموقع لأن ما عندها صورة. أول ما تصوّرها تطلع وحدها.</p> : null}
        {done.pics ? <p className="bad">{fmt(done.pics)} من الصور ما انقرت.</p> : null}
        {done.bad.length ? <p className="bad">ما نزلت: {done.bad.slice(0, 12).join('، ')}{done.bad.length > 12 ? `، و${fmt(done.bad.length - 12)} غيرها` : ''}</p> : null}
        <div className="row">
          {done.hid ? (
            <Link className="btn y" href={`/products/?t=pic&shop=${shop}`}>
              <Icon n="cam" />
              صوّر اللي بلا صورة
            </Link>
          ) : null}
          <a className={`btn ${done.hid ? 'ghost' : 'y'}`} href={asset(`store/?id=${shop}`)} target="_blank" rel="noopener">
            <Icon n="eye" />
            شوفها بالموقع
          </a>
          <Btn className="ghost" onClick={back}>
            ملف ثاني
          </Btn>
        </div>
      </div>
    );
  return (
    <div className="chk" inert={!!go}>
      <div className="bar">
        <span>
          <b>
            <bdi>{src.name}</bdi>
          </b>
          ، {nItems(l.length)}
          {pics ? `، ${fmt(pics)} منها وياها صورة` : ''}
        </span>
        <span className="row">
          <button type="button" onClick={() => ref.current!.click()}>
            ضيف صورها سوية
          </button>
          <button type="button" onClick={back}>
            ملف ثاني
          </button>
        </span>
        <input
          ref={ref}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const f = [...(e.target.files ?? [])];
            e.target.value = '';
            const m = match(l, f).size;
            setFiles((x) => [...x, ...f]);
            if (f.length && !m) fail(new Oops('ولا صورة طلعت باسم مادة. سمّي الصورة باسم المادة، أو صوّرها بعدين من المنتجات'));
          }}
        />
      </div>
      {src.tabs.length > 1 ? <Seg l={src.tabs.map((x, i) => [String(i), x.n || `ورقة ${i + 1}`] as const)} v={String(tab)} set={(k) => { setTab(Number(k)); setMine(null); setEdit(new Map()); setSkip(new Set()); sent.clear(); }} label="ورقة الملف" /> : null}
      {cur !== 'iqd' || pick ? (
        <section className="ask1" data-need={wait || undefined}>
          <h2>الأسعار بالملف مكتوبة بـ</h2>
          <div className="row">
            <Seg
              l={[
                ['iqd', 'الدينار'],
                ['k', 'ألف دينار'],
                ['usd', 'الدولار'],
              ]}
              v={(unit ?? '') as Unit}
              set={setPick}
              label="عملة الأسعار"
            />
            {unit === 'usd' ? (
              <label className="rate">
                <span>كل 100 دولار</span>
                <Num v={hundred} set={setHundred} max={9_999_999} unit="د.ع" ph="150,000" label="سعر الـ100 دولار بالدينار" />
              </label>
            ) : null}
          </div>
          {unit === 'usd' ? <small>السعر يتقرّب لأقرب 250 دينار.</small> : null}
        </section>
      ) : null}
      <details className="map" open={cols.n === undefined || undefined}>
        <summary>
          <span>
            {KEYS.filter(([k]) => cols[k] !== undefined)
              .map(([k, a]) => `${a} من «${heads[cols[k]!] || `العمود ${cols[k]! + 1}`}»`)
              .join('، ')}
            {one && cols.n !== undefined ? '، السعر من آخر السطر' : ''}
          </span>
          <b>غيّر الأعمدة</b>
        </summary>
        <div>
          {KEYS.map(([k, a]) => (
            <Field key={k} t={a}>
              <select
                value={cols[k] ?? ''}
                onChange={(e) => {
                  const v: Cols = { ...cols };
                  if (e.target.value === '') delete v[k];
                  else {
                    const x = Number(e.target.value);
                    for (const o of Object.keys(v) as Key[]) if (v[o] === x) delete v[o];
                    v[k] = x;
                  }
                  setMine(v);
                }}
              >
                <option value="">ماكو</option>
                {Array.from({ length: wide }, (_, i) => (
                  <option key={i} value={i}>
                    {(heads[i] || `العمود ${i + 1}`).slice(0, 26)}: {(t.rows[auto.at]?.[i] ?? '').slice(0, 24)}
                  </option>
                ))}
              </select>
            </Field>
          ))}
        </div>
      </details>
      {swaps ? (
        <div className="fld" data-row>
          <span>
            بدّل صور المواد الموجودة
            <small>{nItems(swaps)} عندها صورة بالموقع وصورة بالملف</small>
          </span>
          <Switch on={swap} set={setSwap} label="بدّل صور المواد الموجودة" />
        </div>
      ) : null}
      {l.length ? (
        <>
          <Seg
            l={[
              ['all', 'الكل', l.length],
              ...(n.new ? [['new', 'جديدة', n.new] as const] : []),
              ...(n.edit ? [['edit', 'تتحدّث', n.edit] as const] : []),
              ...(n.same ? [['same', 'نفسها', n.same] as const] : []),
              ...(n.bad ? [['bad', 'تحتاج نظرة', n.bad] as const] : []),
            ]}
            v={view}
            set={setView}
            label="الحالة"
          />
          {lost > 1 && (view === 'bad' || view === 'all') ? (
            <label className="lost">
              <span>{nItems(lost)} ما عرفنا قسمها. حطها كلها بـ</span>
              <select value="" onChange={(e) => setEdit((m) => { const x = new Map(m); for (const i of l) if (i.s === 'dept') x.set(i.k, { ...x.get(i.k), d: e.target.value as DeptKey }); return x; })}>
                <option value="">اختار قسم</option>
                {DEPT.map(([k, a]) => (
                  <option key={k} value={k}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="tbl" data-k="import">
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="vh">تنزل</span>
                  </th>
                  <th scope="col">المادة</th>
                  <th scope="col">القسم</th>
                  <th scope="col">السعر</th>
                  <th scope="col">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {page.map((x) => (
                  <Item key={x.k} x={x} b={use(x) ?? (has(x) ? undefined : pic(x))} cols={cols} wait={wait} on={!skip.has(x.k)} flip={() => setSkip((s) => { const m = new Set(s); if (!m.delete(x.k)) m.add(x.k); return m; })} put={(v) => put(x.k, v)} />
                ))}
              </tbody>
            </table>
          </div>
          <Pager n={shown.length} at={at} size={SIZE} set={setAt} />
          <div className="pick imb">
            {go ? (
              <>
                <progress max={go.of} value={go.n} aria-label={go.t} />
                <b>
                  {go.t} {fmt(Math.round((go.n / Math.max(1, go.of)) * 100))}%
                </b>
              </>
            ) : (
              <>
                <span>
                  <b>{[fresh ? `${nItems(fresh)} جديدة` : '', todo.length - fresh ? `${nItems(todo.length - fresh)} تتحدّث` : ''].filter(Boolean).join('، ') || 'ماكو شي ينزل'}</b>
                  {hid ? <small>{fmt(hid)} بلا صورة، تنزل مخفية لحد ما تصوّرها</small> : null}
                </span>
                <Btn y disabled={!todo.length || wait} onClick={() => void send()}>
                  {wait ? (unit === null ? 'حدد العملة أول' : 'اكتب سعر الدولار') : 'نزّلها'}
                </Btn>
              </>
            )}
          </div>
        </>
      ) : (
        <Empty t="ما لگينا مواد بهاي الورقة" say="اختار عمود الاسم من «غيّر الأعمدة»، أو ورقة ثانية." />
      )}
    </div>
  );
}
function Item({ x, b, cols, wait, on, flip, put }: { x: Line; b: Blob | undefined; cols: Cols; wait: boolean; on: boolean; flip: () => void; put: (v: { p?: number | null; d?: DeptKey }) => void }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!b) return setUrl('');
    const u = URL.createObjectURL(b);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [b]);
  const img = url || (x.hit && (x.hit.img || x.hit.photo) ? picUrl(x.hit) : '');
  const bad = isBad(x.s);
  const ch = x.s === 'edit' ? Object.keys(diff(x, cols)) : [];
  const rest = ch.filter((k) => k !== 'p').map((k) => (k === 'st' ? `المخزون ${x.hit!.stock == null ? '' : `${fmt(x.hit!.stock)} ← `}${fmt(x.st ?? 0)}` : NAME[k]));
  return (
    <tr data-off={!on || undefined} data-bad={bad || undefined}>
      <td className="ck">
        <input type="checkbox" checked={on && !['twin', 'dup', 'name', 'kids'].includes(x.s)} disabled={['twin', 'dup', 'name', 'kids'].includes(x.s)} aria-label={`نزّل ${x.n}`} onChange={flip} />
      </td>
      <th scope="row" className="pic">
        {img ? <img className="th" src={img} alt="" width={52} height={52} /> : <span className="th nil" aria-label="بلا صورة"><Icon n="cam" /></span>}
        <span>
          <b>{x.n || 'بلا اسم'}</b>
          <small>{[x.u, x.st === null ? '' : x.st === 0 ? 'خلصت' : `بالمخزن ${fmt(x.st)}`].filter(Boolean).join('، ')}</small>
        </span>
      </th>
      <td>
        <select aria-label={`قسم ${x.n}`} value={x.d ?? ''} onChange={(e) => put({ d: e.target.value as DeptKey })}>
          {x.d ? null : <option value="">اختار قسم</option>}
          {DEPT.map(([k, a]) => (
            <option key={k} value={k}>
              {a}
            </option>
          ))}
        </select>
      </td>
      <td>
        {wait ? (
          <bdi>{x.raw}</bdi>
        ) : (
          <>
            <Num v={x.p} set={(p) => put({ p })} max={1e9} label={`سعر ${x.n}`} />
            {ch.includes('p') ? <small>كان {fmt(x.hit!.price)}</small> : x.s === 'price' && x.raw ? <small className="bad">بالملف: {x.raw.slice(0, 24)}</small> : null}
          </>
        )}
      </td>
      <td className="st">
        <span className="tag" data-s={TONE[x.s]}>
          {SAY[x.s]}
        </span>
        {rest.length ? <small>{rest.join('، ')}</small> : null}
      </td>
    </tr>
  );
}
