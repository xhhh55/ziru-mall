'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { fmt, nItems, showPhone } from '@/lib/base';
import { SECTORS, type SectorKey } from '@/lib/config';
import type { Status } from '@/lib/types';
import { can, useAct, useApp, useLate, useLoad, useMe } from '~/lib/app';
import { ago, bday, DRILL, drill, excel, dayStart, late, NEXT, OCOLS, shops, STATUS, term, type OrderRow } from '~/lib/data';
import { db } from '~/lib/db';
import { Btn, Empty, Head, Money, Pager, Seek, Seg, Wait } from './kit';
import { OrderSheet, sectorName, step, Tag } from './Order';

type Tab = 'open' | Status | 'all' | 'issue';
const SIZE = 30;
export function Orders() {
  const me = useMe();
  const boss = can(me, 'orders');
  const { v } = useApp();
  const p = useSearchParams();
  const router = useRouter();
  const open = p.get('id');
  const [tab, setTab] = useState<Tab>((p.get('t') as Tab) || 'open');
  const [q, setQ] = useState(p.get('q') ?? '');
  const [shop, setShop] = useState('');
  const [sec, setSec] = useState<'' | SectorKey>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [at, setAt] = useState(0);
  const [busy, run] = useAct();
  const s = useLate(term(q));
  const sl = useLoad(async () => (boss ? shops() : []), [boss]);
  const make = (f: number, t: number) => {
    let r = db().from('orders').select(OCOLS, { count: 'exact' }).order('created_at', { ascending: tab === 'new' }).range(f, t);
    if (tab === 'open') r = r.in('status', ['new', 'ok', 'prep', 'ship']);
    else if (tab === 'issue') r = r.eq('status', 'ship').neq('issue', '');
    else if (tab !== 'all') r = r.eq('status', tab);
    if (s) r = r.or(`id.ilike.*${s}*,data->cust->>phone.ilike.*${s}*,data->cust->>name.ilike.*${s}*`);
    if (shop) r = r.eq('shop_id', shop);
    if (sec) r = r.eq('sector', sec);
    if (from) r = r.gte('created_at', dayStart(from));
    if (to) r = r.lt('created_at', new Date(+new Date(dayStart(to)) + 864e5).toISOString());
    return r;
  };
  const l = useLoad(async () => {
    const r = await make(at * SIZE, at * SIZE + SIZE - 1);
    if (r.error) throw r.error;
    return { n: r.count ?? 0, rows: r.data as unknown as OrderRow[] };
  }, [tab, s, shop, sec, from, to, at, v.orders]);
  /* طلب التجربة المفتوح يطلع فوگ الطلبات، وما يدخل بعددها ولا بملف الإكسل */
  const dr = useLoad(async () => (me.shop ? drill(me.shop.id) : null), [me.shop?.id, v.orders]);
  const test = dr.d && !at && !s && !sec && !from && !to && (tab === 'open' ? !['done', 'cancel'].includes(dr.d.status) : tab === dr.d.status && !['done', 'cancel'].includes(tab)) ? [dr.d] : [];
  const reset = <T,>(f: (x: T) => void) => (x: T): void => {
    setAt(0);
    f(x);
  };
  const show = (id: string | null): void => router.replace(id ? `/orders/?id=${id}` : '/orders/', { scroll: false });
  const down = (): void =>
    void run(async () => {
      const rows: OrderRow[] = [];
      for (let i = 0; i < 5000; i += 1000) {
        const r = await make(i, i + 999);
        if (r.error) throw r.error;
        rows.push(...(r.data as unknown as OrderRow[]));
        if (r.data.length < 1000) break;
      }
      await excel(`orders-${bday()}`, 'الطلبات', [
        ['الرقم', 'التاريخ', 'المحل', 'الحالة', 'القطاع', 'الزبون', 'الموبايل', 'العنوان', 'المواد', 'التوصيل', 'الكوبون', 'الخصم', 'المجموع', 'رجع للزبون', 'السائق'],
        ...rows.map((o) => [o.id, new Date(o.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Baghdad' }), o.data.shopName, STATUS[o.status], sectorName(o.sector), o.data.cust.name, o.data.cust.phone, o.data.cust.addr, o.data.items.map((i) => `${i.n} × ${i.q} ${i.u}`).join(' | '), o.data.fee, o.data.cp?.code ?? '', o.data.cp?.off ?? 0, o.data.total, o.refund, o.drv?.name ?? '']),
      ]);
    });
  const tabs: [Tab, string, number?][] = [
    ['open', 'المفتوحة'],
    ['new', 'جديدة', me.n.new],
    ['ok', 'مقبولة'],
    ['prep', 'تتجهّز'],
    ['ship', 'بالطريق'],
    ['issue', 'بيها مشكلة', me.n.issue],
    ['done', 'واصلة'],
    ['cancel', 'ملغية'],
    ['all', 'الكل'],
  ];
  return (
    <>
      <Head t="الطلبات" say={me.n.late ? `${fmt(me.n.late)} متأخر أكثر من ساعة بلا رد` : undefined}>
        <Btn i="save" className="ghost" busy={busy} onClick={down}>
          نزّلها إكسل
        </Btn>
      </Head>
      <Seg l={tabs} v={tab} set={reset(setTab)} label="حالة الطلب" />
      <div className="tools">
        <Seek v={q} set={reset(setQ)} ph="رقم الطلب، اسم الزبون، أو موبايله" />
        {boss ? (
          <select aria-label="المحل" value={shop} onChange={(e) => reset(setShop)(e.target.value)}>
            <option value="">كل المحلات</option>
            {sl.d?.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        ) : null}
        <select aria-label="القطاع" value={sec} onChange={(e) => reset(setSec)(e.target.value as SectorKey)}>
          <option value="">كل القطاعات</option>
          {SECTORS.map((x) => (
            <option key={x.k} value={x.k}>
              {x.n}
            </option>
          ))}
        </select>
        <label className="dt">
          من
          <input type="date" value={from} max={to || bday()} onChange={(e) => reset(setFrom)(e.target.value)} />
        </label>
        <label className="dt">
          إلى
          <input type="date" value={to} min={from} max={bday()} onChange={(e) => reset(setTo)(e.target.value)} />
        </label>
      </div>
      <Wait q={l}>
        {(d) =>
          d.rows.length || test.length ? (
            <>
              <OrderTable rows={[...test, ...d.rows]} boss={boss} show={show} busy={busy} next={(o) => void run(async () => { const n = NEXT[o.status]!; await step(o, n[0]); l.again(); }, `${o.drill ? 'التجربة' : o.id}: ${STATUS[NEXT[o.status]![0]]}`)} />
              <Pager n={d.n} at={at} size={SIZE} set={setAt} />
            </>
          ) : s || shop || sec || from || to ? (
            <Empty t="ماكو طلب بهذا البحث">
              <Btn onClick={() => { setQ(''); setShop(''); setSec(''); setFrom(''); setTo(''); setTab('all'); setAt(0); }}>امسح البحث</Btn>
            </Empty>
          ) : (
            <Empty t={tab === 'open' || tab === 'all' ? 'ماكو طلبات هسه' : 'ماكو طلب بهالحالة'} say="أول ما يطلب زبون يطلع هنا وحده ويوصلك صوت وإشعار." />
          )
        }
      </Wait>
      {open ? <OrderSheet key={open} id={open} onClose={() => show(null)} changed={open === DRILL ? dr.again : l.again} /> : null}
    </>
  );
}
export function OrderTable({ rows, boss, show, next, busy }: { rows: OrderRow[]; boss: boolean; show: (id: string) => void; next?: (o: OrderRow) => void; busy?: boolean }) {
  return (
    <div className="tbl" data-k="orders">
      <table>
        <thead>
          <tr>
            <th scope="col">الطلب</th>
            <th scope="col">الزبون</th>
            <th scope="col">المبلغ</th>
            <th scope="col">الحالة</th>
            {next ? (
              <th scope="col">
                <span className="vh">الخطوة الجاية</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id} data-late={late(o) || undefined}>
              <th scope="row">
                <button type="button" className="cover" onClick={() => show(o.id)}>
                  {o.drill ? 'طلب تجربة' : <bdi dir="ltr">{o.id}</bdi>}
                </button>
                <small>
                  {boss ? `${o.data.shopName}، ` : ''}
                  {ago(o.created_at)}
                </small>
              </th>
              <td>
                {o.data.cust.name}
                {o.drill ? <small>ما ينحسب بالمبيعات</small> : <small dir="ltr">{showPhone(o.data.cust.phone)}</small>}
              </td>
              <td>
                <Money v={o.data.total} small />
                <small>
                  {nItems(o.data.items.length)}
                  {o.sector ? `، ${sectorName(o.sector)}` : ''}
                </small>
              </td>
              <td>
                <Tag s={o.status} late={late(o)} />
                {o.issue && o.status === 'ship' ? <small className="bad">{o.issue}</small> : o.drv ? <small>{o.drv.name}</small> : null}
              </td>
              {next ? (
                <td className="do">
                  {NEXT[o.status] ? (
                    <Btn className={o.status === 'new' ? 'sm' : 'sm ghost'} disabled={busy} onClick={() => next(o)}>
                      {NEXT[o.status]![1]}
                    </Btn>
                  ) : null}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
