// ورق اللوحة: فاتورة الطلب، كشف حساب المحل، وتقرير المبيعات. كلها تنرسم بالجهاز
import { fmt, showPhone } from '@/lib/base';
import { DEPTS } from '@/lib/catalog';
import { bill, date } from '@/lib/papers';
import { give, ltr, neg, pdf, type Block } from '@/lib/pdf';
import type { DeptKey } from '@/lib/types';
import { KIND, side, told, type Statement } from '~/ui/Accounts';
import { sectorName } from '~/ui/Order';
import type { Stats } from '~/ui/Reports';
import { bday, siteAll, type OrderRow } from './data';
import { db, must } from './db';

const iqd = (n: number): string => `${fmt(n)} د.ع`;
const sign = (n: number): string => (n < 0 ? neg(fmt(-n)) : fmt(n));
const noon = (d: string): string => date(`${d}T12:00:00+03:00`);
const span = (a: string, b: string): string => (a === b ? noon(a) : `من ${noon(a)} إلى ${noon(b)}`);

export async function billOf(o: OrderRow): Promise<void> {
  const [c, s] = await Promise.all([siteAll(), db().from('shops').select('area,phone,demo').eq('id', o.shop_id).maybeSingle()]);
  const shop = must(s) as { area: string; phone: string; demo: boolean } | null;
  const done = o.hist.find((h) => h.s === 'done')?.t;
  await give(
    `ZIRU-${o.id}.pdf`,
    await pdf(
      bill(
        {
          id: o.drill ? 'تجربة' : o.id,
          shop: o.data.shopName,
          shopSay: [shop?.area, shop?.phone && showPhone(shop.phone)].filter(Boolean).join('، '),
          at: o.created_at,
          ...(done ? { done } : {}),
          status: o.status,
          items: o.data.items,
          fee: o.data.fee,
          total: o.data.total,
          cust: o.data.cust,
          ...(o.data.cp ? { cp: o.data.cp } : {}),
          ...(o.refund ? { refund: o.refund } : {}),
          demo: !!o.drill || !!shop?.demo,
        },
        c.rules,
      ),
    ),
  );
}
export async function statementPdf({ d, name, a, b }: { d: Statement; name: string; a: string; b: string }): Promise<void> {
  const blocks: Block[] = [
    {
      k: 'nums',
      l: [
        ['طلبات وصلت', fmt(d.sum.n)],
        ['بضاعة', iqd(d.sum.goods)],
        ['عمولة المول', iqd(d.sum.cut)],
        ...(d.sum.back ? ([['بضاعة رجعت', iqd(d.sum.back)]] as [string, string][]) : []),
        ...(d.sum.off ? ([['كوبونات المحل', iqd(d.sum.off)]] as [string, string][]) : []),
        ...(d.sum.fee ? ([['توصيل وصّله المحل', iqd(d.sum.fee)]] as [string, string][]) : []),
      ],
    },
    {
      k: 'table',
      cols: [
        { t: 'التاريخ', w: 15 },
        { t: 'الحركة', w: 22 },
        { t: 'التفاصيل', w: 45 },
        { t: 'للمحل أو عليه', w: 18, end: true },
      ],
      rows: [...d.rows].reverse().map((x) => [ltr(bday(x.t)), `${KIND[x.kind]}${x.order ? ` ${ltr(x.order)}` : ''}`, [told(x, false), x.note].filter(Boolean).join('. '), sign(x.amount)]),
      none: 'ماكو حركة بهاي الفترة',
    },
    {
      k: 'sum',
      l: [
        ['الرصيد قبل الفترة', sign(d.was)],
        ['حركة الفترة', sign(d.rows.reduce((t, x) => t + x.amount, 0))],
      ],
      big: [side(d.bal, false), iqd(Math.abs(d.bal))],
    },
  ];
  await give(`statement-${a}-${b}.pdf`, await pdf({ title: 'كشف حساب', say: span(a, b), by: [name, 'محل في ZIRU MALL'], blocks, foot: `ZIRU MALL، الرصيد لحد ${date(Date.now())}. علامة الناقص تعني مبلغاً على المحل.` }));
}
export async function reportPdf({ d, name, a, b }: { d: Stats; name: string; a: string; b: string }): Promise<void> {
  const rank = (t: string, h: [string, string, string], rows: string[][]): Block[] =>
    rows.length
      ? [
          { k: 'h', t },
          { k: 'table', cols: [{ t: h[0], w: 54 }, { t: h[1], w: 20 }, { t: h[2], w: 26, end: true }], rows },
        ]
      : [];
  const dm = (x: string): string => new Date(`${x}T12:00:00+03:00`).toLocaleDateString('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long' });
  const blocks: Block[] = [
    {
      k: 'nums',
      l: [
        ['المبيعات', iqd(d.now.v)],
        ['الطلبات', fmt(d.now.n)],
        ['معدل الطلب', d.now.n ? iqd(Math.round(d.now.v / d.now.n)) : '0'],
        ['الزبائن', fmt(d.now.people)],
        ['وصلت', fmt(d.now.done)],
        ['ملغية', fmt(d.cancel)],
        ['أجور التوصيل', iqd(d.now.fee)],
        ['مرتجعات', d.refund.n ? `${fmt(d.refund.n)}، رجع ${fmt(d.refund.v)}` : '0'],
        ['خصم الكوبونات', iqd(d.coupon.v)],
      ],
    },
    ...(d.days.length > 1 ? ([{ k: 'h', t: 'المبيعات كل يوم' }, { k: 'bars', l: d.days.map((x) => ({ t: dm(x.d), v: x.v })), say: iqd }] as Block[]) : []),
    ...(name ? [] : rank('المحلات', ['المحل', 'الطلبات', 'المبيعات د.ع'], d.shops.map((x) => [x.k, fmt(x.n), fmt(x.v)]))),
    ...rank('أكثر المواد مبيعاً', ['المادة', 'الكمية', 'المبيعات د.ع'], d.items.map((x) => [x.k, `${fmt(x.q)} ${x.u}`, fmt(x.v)])),
    ...rank('الأقسام', ['القسم', 'الطلبات', 'المبيعات د.ع'], d.depts.map((x) => [DEPTS[x.k as DeptKey] ?? x.k, fmt(x.n), fmt(x.v)])),
    ...rank('سكني وتجاري وخدمي', ['القطاع', 'الطلبات', 'المبيعات د.ع'], d.sectors.map((x) => [sectorName(x.k) || 'الزبون ما حدد', fmt(x.n), fmt(x.v)])),
    ...rank('مناطق الزبائن', ['المنطقة', 'الطلبات', 'المبيعات د.ع'], d.areas.map((x) => [x.k, fmt(x.n), fmt(x.v)])),
    { k: 'p', t: 'المبيعات تشمل كل الطلبات عدا الملغية، مع أجرة التوصيل، وبعد الخصم والمرتجعات.' },
  ];
  await give(`report-${a}-${b}.pdf`, await pdf({ title: 'تقرير المبيعات', say: span(a, b), by: [name || 'كل المحلات', 'ZIRU MALL'], blocks, foot: `ZIRU MALL، طلع يوم ${date(Date.now())}` }));
}
