// فاتورة الطلب: نفس الورقة عند الزبون وعند المحل وعند الإدارة
import { fmt, qty, showPhone } from './base';
import { fullAddr } from './zone';
import { ltr, neg, type Paper } from './pdf';
import type { Customer, OrderLine, Status } from './types';

const day = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { timeZone: 'Asia/Baghdad', day: 'numeric', month: 'long', year: 'numeric' });
export const date = (t: number | string): string => day.format(new Date(t));
const iqd = (n: number): string => `${fmt(n)} د.ع`;

export interface Bill {
  id: string;
  shop: string;
  shopSay: string;
  at: number | string;
  done?: number;
  status: Status;
  items: OrderLine[];
  fee: number;
  total: number;
  cust: Customer | null;
  cp?: { code: string; off: number };
  refund?: number;
  /** محل نموذج أو طلب تجربة: مو بيع حقيقي */
  demo?: boolean;
}
export function bill(o: Bill, mall: { name: string; lic: string }): Paper {
  const goods = o.items.reduce((a, i) => a + Math.round(i.p * i.q), 0);
  const c = o.cust;
  const paid = o.status === 'done';
  return {
    title: 'فاتورة',
    say: `رقم ${ltr(o.id)}، ${date(o.at)}`,
    by: [o.shop, o.shopSay || 'محل في ZIRU MALL'],
    blocks: [
      ...(o.demo ? [{ k: 'p' as const, soft: true, t: 'هذا طلب تجربة لمحل نموذج. الورقة للعرض فقط ولا تمثل بيعاً.' }] : []),
      {
        k: 'kv',
        l: [
          ...(c?.name ? ([['الزبون', `${c.name}${c.phone ? `، ${ltr(showPhone(c.phone))}` : ''}`]] as [string, string][]) : []),
          ...(c?.addr ? ([['عنوان التوصيل', `${fullAddr(c)}${c.floor ? `، الطابق ${c.floor}` : ''}`]] as [string, string][]) : []),
          ['الدفع', paid ? `مدفوعة نقداً عند الاستلام${o.done ? `، ${date(o.done)}` : ''}` : 'نقداً عند الاستلام'],
          ...(c?.note ? ([['ملاحظة', c.note]] as [string, string][]) : []),
        ],
      },
      {
        k: 'table',
        cols: [
          { t: 'المادة', w: 46 },
          { t: 'الكمية', w: 16 },
          { t: 'السعر', w: 18 },
          { t: 'المبلغ د.ع', w: 20, end: true },
        ],
        rows: o.items.map((i) => [i.n, qty(i.q, i.u), fmt(i.p), fmt(Math.round(i.p * i.q))]),
      },
      {
        k: 'sum',
        l: [
          ['البضاعة', fmt(goods)],
          ['التوصيل', o.fee ? fmt(o.fee) : 'مجاني'],
          ...(o.cp ? ([[`خصم الكوبون ${ltr(o.cp.code)}`, neg(fmt(o.cp.off))]] as [string, string][]) : []),
          ...(o.refund ? ([['رجع للزبون', neg(fmt(o.refund))]] as [string, string][]) : []),
        ],
        big: [o.refund ? 'الصافي' : paid ? 'المجموع المدفوع' : 'المجموع', iqd(o.total - (o.refund ?? 0))],
      },
    ],
    foot: `بيعت عن طريق ${mall.name && mall.name !== 'ZIRU MALL' ? `ZIRU MALL، ${mall.name}` : 'ZIRU MALL'}${mall.lic ? `، إجازة ${mall.lic}` : ''}. احتفظ بالفاتورة للإرجاع والاستبدال.`,
  };
}
