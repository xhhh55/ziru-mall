'use client';
// المحلات: فتح محل ينصير من هنا بس، ويا حسابه وطلبات الانضمام
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { asset, digits, fmt, nItems, nShops } from '@/lib/base';
import { GROUPS } from '@/lib/catalog';
import { useAct, useApp, useLoad, useMe } from '~/lib/app';
import { ago, shops, wa, type ShopRow } from '~/lib/data';
import { accounts, db, must, rpc } from '~/lib/db';
import { ask, Btn, Empty, Field, Head, Seek, Sheet, Switch, Wait } from './kit';
import { Pass, type NewPass } from './Pass';
import { ShopLink } from './Poster';
import { checkShop, ShopEdit, ShopFields, shopVals } from './ShopForm';
import { Icon } from './Icon';

interface Join {
  id: number;
  name: string;
  phone: string;
  area: string;
  sells: string[];
  created_at: string;
}
interface Member {
  user_id: string;
  shop_id: string | null;
  email: string;
  active: boolean;
}
export function Shops() {
  const me = useMe();
  const own = me.role === 'owner';
  const { v } = useApp();
  const sp = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [busy, run] = useAct();
  const [ord, setOrd] = useState<ShopRow[] | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [pass, setPass] = useState<NewPass | null>(null);
  const [from, setFrom] = useState<Join | null>(null);
  const l = useLoad(shops, [v.shops]);
  const js = useLoad(async () => must(await db().from('join_requests').select('id,name,phone,area,sells,created_at').eq('status', 'new').order('created_at')) as Join[], [v.notes]);
  const mem = useLoad(async () => (own ? (must(await db().from('members').select('user_id,shop_id,email,active').eq('role', 'vendor')) as Member[]) : []), [own, v.shops]);
  useEffect(() => setOrd(null), [l.d]);
  const id = sp.get('id');
  const show = (x: string | null): void => router.replace(x ? `/shops/?id=${x}` : '/shops/', { scroll: false });
  const all = ord ?? l.d ?? [];
  const rows = q.trim() ? all.filter((s) => `${s.name} ${s.area}`.includes(q.trim())) : all;
  const demo = all.filter((s) => s.demo).length;
  const move = (a: string, b: string): void => {
    const n = [...all];
    const i = n.findIndex((s) => s.id === a);
    const j = n.findIndex((s) => s.id === b);
    if (i < 0 || j < 0 || i === j) return;
    n.splice(j, 0, n.splice(i, 1)[0]!);
    setOrd(n);
  };
  const keep = (n: ShopRow[]): void =>
    void run(async () => {
      await rpc('sort_shops', { ids: n.map((s) => s.id) });
      l.again();
    }, 'تغيّر ترتيب المحلات بالموقع');
  return (
    <>
      <Head t="المحلات" say={l.d ? `${nShops(l.d.length)}. الترتيب هنا نفسه بالموقع` : undefined}>
        <Btn y i="plus" onClick={() => show('new')}>
          افتح محل
        </Btn>
      </Head>
      {js.d?.length ? (
        <section className="joins">
          <h2>يريدون ينضمون</h2>
          <ul>
            {js.d.map((j) => (
              <li key={j.id}>
                <div>
                  <b>{j.name}</b>
                  <p>
                    {j.area}، {ago(j.created_at)}
                  </p>
                  <p>{j.sells.map((k) => GROUPS.find((g) => g.k === k)?.n).filter(Boolean).join('، ')}</p>
                </div>
                <div className="row">
                  <a className="btn ghost sm" href={wa(j.phone)} target="_blank" rel="noopener noreferrer">
                    <Icon n="chat" />
                    واتساب
                  </a>
                  <Btn
                    y
                    className="sm"
                    onClick={() => {
                      setFrom(j);
                      show('new');
                    }}
                  >
                    افتح محله
                  </Btn>
                  <button
                    type="button"
                    className="tx"
                    onClick={async () => {
                      if (await ask({ t: `ترفض طلب ${j.name}؟`, yes: 'ارفضه', bad: true }))
                        void run(async () => {
                          must(await db().from('join_requests').update({ status: 'no' }).eq('id', j.id).select('id'));
                          js.again();
                        }, 'انرفض الطلب');
                    }}
                  >
                    ارفضه
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {demo && own ? (
        <p className="bar">
          <span>
            {nShops(demo)} عرض، مكتوب عليها «نموذج» بالموقع. من تجيك محلات حقيقية، شيلها كلها بضغطة.
          </span>
          <button
            type="button"
            onClick={async () => {
              if (await ask({ t: 'تحذف كل محلات العرض؟', say: `${nShops(demo)} ويا بضاعتها تنشال من الموقع هسه وما ترجع. اللي عنده طلب مفتوح يبقى لحد ما يخلص.`, yes: 'احذفها', bad: true })) void run(async () => { await rpc('drop_demo'); l.again(); }, 'انحذفت محلات العرض');
            }}
          >
            احذف محلات العرض
          </button>
        </p>
      ) : null}
      {all.length > 8 ? (
        <div className="tools">
          <Seek v={q} set={setQ} ph="اسم المحل أو منطقته" />
        </div>
      ) : null}
      <Wait q={l}>
        {() =>
          rows.length ? (
            <ul className="shops">
              {rows.map((s, i) => {
                const m = mem.d?.find((x) => x.shop_id === s.id);
                return (
                  <li
                    key={s.id}
                    data-off={!s.live || undefined}
                    data-drag={drag === s.id || undefined}
                    draggable={!q}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      setDrag(s.id);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (drag) move(drag, s.id);
                    }}
                    onDrop={(e) => e.preventDefault()}
                    onDragEnd={() => {
                      setDrag(null);
                      if (ord) keep(ord);
                    }}
                  >
                    <span className="mv">
                      <button type="button" className="ib" disabled={!!q || i === 0 || busy} aria-label={`صعّد ${s.name}`} onClick={() => { const n = [...all]; n.splice(i - 1, 0, n.splice(i, 1)[0]!); setOrd(n); keep(n); }}>
                        <Icon n="up" />
                      </button>
                      <button type="button" className="ib dn" disabled={!!q || i === all.length - 1 || busy} aria-label={`نزّل ${s.name}`} onClick={() => { const n = [...all]; n.splice(i + 1, 0, n.splice(i, 1)[0]!); setOrd(n); keep(n); }}>
                        <Icon n="up" />
                      </button>
                    </span>
                    <div className="nm">
                      <button type="button" className="cover" onClick={() => show(s.id)}>
                        {s.name}
                      </button>
                      <small>
                        {[s.area, nItems(s.products[0]?.count ?? 0)].filter(Boolean).join('، ')}
                        {s.demo ? <span className="tag">نموذج</span> : null}
                      </small>
                    </div>
                    <small className="ac">{s.demo ? '' : own && mem.d ? (m ? <bdi dir="ltr">{m.email}</bdi> : <span className="bad">بلا حساب</span>) : ''}</small>
                    <Switch
                      on={s.live}
                      busy={busy}
                      label={`${s.name} مفتوح بالموقع`}
                      set={(x) =>
                        void run(async () => {
                          await rpc('edit_shop', { sid: s.id, s: { live: x } });
                          l.again();
                        }, x ? `${s.name} رجع بالموقع` : `${s.name} انخفى من الموقع`)
                      }
                    />
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty t={q ? 'ماكو محل بهذا الاسم' : 'بعد ماكو محلات'} say={q ? undefined : 'افتح أول محل، وانطي صاحبه حسابه، ويبدي ينزّل بضاعته.'} />
          )
        }
      </Wait>
      {id === 'new' ? (
        <OpenShop
          j={from}
          onClose={() => {
            setFrom(null);
            show(null);
          }}
          done={(p) => {
            setFrom(null);
            l.again();
            js.again();
            mem.again();
            show(null);
            if (p) setPass(p);
          }}
        />
      ) : null}
      {id && id !== 'new' && l.d?.some((s) => s.id === id) ? <ShopSheet key={id} s={l.d.find((s) => s.id === id)!} m={mem.d?.find((x) => x.shop_id === id)} own={own} onClose={() => show(null)} again={() => { l.again(); mem.again(); }} setPass={setPass} /> : null}
      {pass ? <Pass p={pass} onClose={() => setPass(null)} /> : null}
    </>
  );
}
function OpenShop({ j, onClose, done }: { j: Join | null; onClose: () => void; done: (p: NewPass | null) => void }) {
  const [v, setV] = useState(() => shopVals(j ? { name: j.name, area: j.area, phone: j.phone } : undefined));
  const [mail, setMail] = useState('');
  const [live, setLive] = useState(true);
  const [sid, setSid] = useState('');
  const [busy, run] = useAct();
  return (
    <Sheet
      title="محل جديد"
      say={j ? 'من طلب انضمام' : undefined}
      onClose={onClose}
      dirty={!!v.name || !!mail}
      foot={
        <Btn
          y
          busy={busy}
          onClick={() =>
            void run(async () => {
              checkShop(v);
              let id = sid;
              if (!id) {
                id = await rpc<string>('open_shop', { s: { ...v, phone: digits(v.phone), live, ...(j ? { join: j.id } : {}) } });
                setSid(id);
              }
              let p: NewPass | null = null;
              if (mail.trim()) {
                const r = await accounts<{ password?: string }>({ do: 'link', shop: id, email: mail });
                if (r.password) p = { who: v.name, email: mail.trim().toLowerCase(), password: r.password, ...(digits(v.phone).length === 11 ? { phone: digits(v.phone) } : {}) };
              }
              done(p);
            }, `انفتح ${v.name.trim()}`)
          }
        >
          {sid ? 'سوي الحساب' : 'افتح المحل'}
        </Btn>
      }
    >
      <div className="form">
        <ShopFields v={v} set={setV} />
        <div className="fld" data-row>
          <span>يطلع بالموقع من هسه</span>
          <Switch on={live} set={setLive} label="يطلع بالموقع من هسه" />
        </div>
        <Field t="إيميل صاحب المحل" say="يطلعله حساب ولوحة خاصة: طلباته، بضاعته، وتقاريره بس. تكدر تضيفه بعدين.">
          <input type="email" dir="ltr" maxLength={80} value={mail} onChange={(e) => setMail(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  );
}
function ShopSheet({ s, m, own, onClose, again, setPass }: { s: ShopRow; m: Member | undefined; own: boolean; onClose: () => void; again: () => void; setPass: (p: NewPass) => void }) {
  const [mail, setMail] = useState('');
  const [busy, run] = useAct();
  const n = s.products[0]?.count ?? 0;
  const link = (email: string, fresh: boolean): void =>
    void run(async () => {
      const r = await accounts<{ password?: string }>({ do: 'link', shop: s.id, email, reset: fresh });
      again();
      setMail('');
      if (r.password) setPass({ who: s.name, email: email.trim().toLowerCase(), password: r.password, ...(/^07\d{9}$/.test(digits(s.phone)) ? { phone: digits(s.phone) } : {}) });
    });
  return (
    <Sheet title={s.name} say={`${nItems(n)}${s.demo ? '، محل عرض' : ''}`} onClose={onClose}>
      <div className="row">
        <Link className="btn ghost sm" href={`/products/?shop=${s.id}`}>
          <Icon n="tag" />
          منتجاته
        </Link>
        <Link className="btn ghost sm" href={`/import/?shop=${s.id}`}>
          <Icon n="up" />
          ارفع بضاعته من إكسل
        </Link>
        {own && !s.demo ? (
          <Link className="btn ghost sm" href={`/money/?id=${s.id}`}>
            <Icon n="cash" />
            حسابه وعمولته
          </Link>
        ) : null}
        <a className="btn ghost sm" href={asset(`store/?id=${s.id}`)} target="_blank" rel="noopener">
          <Icon n="eye" />
          شوفه بالموقع
        </a>
      </div>
      <ShopLink s={s} />
      <ShopEdit s={s} saved={again} />
      <section className="sec">
        <h3>حساب صاحب المحل</h3>
        {m ? (
          <>
            <p>
              <bdi dir="ltr">{m.email}</bdi>
            </p>
            <Btn className="ghost sm" busy={busy} onClick={async () => { if (await ask({ t: 'تطلع كلمة سر جديدة؟', say: 'القديمة توگف، ويطلع من كل أجهزته.', yes: 'طلّع وحدة جديدة' })) link(m.email, true); }}>
              كلمة سر جديدة
            </Btn>
          </>
        ) : (
          <>
            <Field t="إيميله" say="يطلعله حساب ولوحة خاصة بمحله بس">
              <input type="email" dir="ltr" maxLength={80} value={mail} onChange={(e) => setMail(e.target.value)} />
            </Field>
            <Btn className="sm" busy={busy} disabled={!mail.trim()} onClick={() => link(mail, false)}>
              سوي حساب
            </Btn>
          </>
        )}
      </section>
      <section className="sec">
        <div className="fld" data-row>
          <span>
            محل عرض
            <small>ينكتب عليه «نموذج» بالموقع</small>
          </span>
          <Switch on={s.demo} busy={busy} label="محل عرض" set={(x) => void run(async () => { await rpc('edit_shop', { sid: s.id, s: { demo: x } }); again(); }, 'انحفظ')} />
        </div>
      </section>
      {own ? (
        <section className="sec">
          <Btn
            className="red"
            i="trash"
            busy={busy}
            onClick={async () => {
              if (await ask({ t: `تحذف ${s.name}؟`, say: `المحل وحسابه و${fmt(n)} من بضاعته تنشال وما ترجع. إذا تريد توقفه بس، سد مفتاحه من القائمة.`, yes: 'احذف المحل', bad: true })) void run(async () => { await accounts({ do: 'drop', shop: s.id }); again(); onClose(); }, 'انحذف المحل');
            }}
          >
            احذف المحل
          </Btn>
        </section>
      ) : null}
    </Sheet>
  );
}
