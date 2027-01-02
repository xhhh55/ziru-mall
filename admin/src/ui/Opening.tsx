'use client';
// قبل الافتتاح: شنو باقي على صاحب المول، وشنو باقي على كل محل. كل سطر يتأشر من القاعدة، ماكو مربعات تنضغط باليد
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { cnt, fmt } from '@/lib/base';
import type { Status } from '@/lib/types';
import { toast, useAct, useApp, useLoad, type Load } from '~/lib/app';
import { DRILL, wa } from '~/lib/data';
import { rpc } from '~/lib/db';
import { pushOn, pushState, type PushState } from '~/lib/push';
import { Btn } from './kit';
import { Icon } from './Icon';

interface Shop {
  id: string;
  name: string;
  phone: string;
  live: boolean;
  miss: ('phone' | 'area' | 'hours')[];
  goods: number;
  up: number;
  bare: number;
  drill: Status | null;
  drilled: boolean;
  acct?: boolean;
  seen?: number | null;
  push?: boolean;
}
export interface Open {
  push: boolean;
  did: Partial<Record<'pass' | 'poster' | 'backup' | 'hide', number>>;
  /** المحل */
  shop?: Shop;
  pass?: boolean;
  /** صاحب المول */
  contact?: boolean;
  cut?: boolean;
  rules?: boolean;
  demo?: number;
  shops?: Shop[];
}
type Step = [ok: boolean, t: string, say: string, act?: ReactNode];

const MISS = { phone: 'الموبايل', area: 'المنطقة', hours: 'ساعات الدوام' };
const nGoods = (n: number): string => cnt(n, 'مادة وحدة', 'مادتين', 'مواد', 'مادة');
const nDemo = (n: number): string => cnt(n, 'محل نموذج واحد', 'محلين نموذج', 'محلات نموذج', 'محل نموذج');
const Go = ({ h, children }: { h: string; children: ReactNode }) => (
  <Link className="btn ghost sm" href={h}>
    {children}
  </Link>
);

export function useOpening(on: boolean): Load<Open | null> {
  const { v } = useApp();
  return useLoad(async () => (on ? rpc<Open | null>('opening') : null), [on, v.products, v.shops, v.notes, v.orders, v.site]);
}
function Steps({ t, l, hide }: { t: string; l: Step[]; hide: () => void }) {
  const left = l.filter((x) => !x[0]).length;
  const now = l.findIndex((x) => !x[0]);
  return (
    <section className="steps" aria-labelledby="stp">
      <header>
        <h2 id="stp">{t}</h2>
        <p>
          باقي {fmt(left)} من {fmt(l.length)}
        </p>
        <button type="button" className="tx" onClick={hide}>
          خفي القائمة
        </button>
      </header>
      <ol>
        {l.map(([ok, name, say, act], i) => (
          <li key={name} data-ok={ok || undefined} data-now={i === now || undefined}>
            <i aria-hidden="true">{ok ? <Icon n="ok" /> : fmt(i + 1)}</i>
            <div>
              <b>
                {name}
                {ok ? <span className="vh">، خلصت</span> : null}
              </b>
              {ok ? null : <p>{say}</p>}
            </div>
            {ok ? null : <div className="row">{act}</div>}
          </li>
        ))}
      </ol>
    </section>
  );
}
/** زر الإشعار بمكانه. إذا المتصفح ما يسمح، يودي للصفحة اللي تشرح */
function PushBtn({ done }: { done: () => void }) {
  const [ps, setPs] = useState<PushState | null>(null);
  const [busy, run] = useAct();
  useEffect(() => void pushState().then(setPs), []);
  if (ps && ps !== 'off') return <Go h="/me/">{ps === 'on' ? 'إعداد الإشعار' : 'شلون أشغّله؟'}</Go>;
  return (
    <Btn className="ghost sm" busy={busy || !ps} onClick={() => void run(async () => { const s = await pushOn(); setPs(s); if (s === 'on') { toast('اشتغل الإشعار على هذا الجهاز'); done(); } })}>
      شغّله هسه
    </Btn>
  );
}
const useHide = (q: Load<Open | null>): (() => void) => {
  const [, run] = useAct();
  return () =>
    void run(async () => {
      await rpc('did', { k: 'hide' });
      q.again();
      toast('انخفت القائمة', () => void rpc('did', { k: 'show' }).then(q.again));
    });
};

/** المحل بأول يوم. ترجع true إذا القائمة بعدها مفتوحة */
export const shopLeft = (o: Open | null): Step[] | null => {
  const s = o?.shop;
  if (!o || !s || o.did.hide) return null;
  const l: Step[] = [
    [!!o.pass, 'غيّر كلمة السر', 'اللي وصلتك من الإدارة يعرفها غيرك. اختار وحدة إلك بس.', <Go key="a" h="/me/">غيّرها</Go>],
    [!s.miss.length, 'كمّل معلومات محلك', `ناقص: ${s.miss.map((k) => MISS[k]).join('، ')}. الزبون يشوفها قبل ما يطلب.`, <Go key="b" h="/shop/">كمّلها</Go>],
    [s.goods > 0, 'نزّل بضاعتك', 'إذا مكتوبة بإكسل تنزل كلها مرة وحدة، وإذا لا، مادة مادة.', <><Go h="/import/">من إكسل</Go><Go h="/products/">مادة مادة</Go></>],
    [s.goods > 0 && !s.bare, 'صوّر كل المواد', s.bare ? `${nGoods(s.bare)} بلا صورة، ومخفية من الزبون لحد ما تتصوّر.` : 'المادة بلا صورة ما تطلع للزبون.', <Go key="c" h={s.bare ? '/products/?t=pic' : '/products/'}>صوّرها</Go>],
    [o.push, 'شغّل إشعار الطلب على موبايلك', 'يوصلك الطلب حتى واللوحة مسدودة. افتح اللوحة من موبايلك وشغّله من هناك.'],
    [s.drilled, 'جرّب طلب', 'يوصلك طلب وهمي، تقبله وتجهّزه وتسلّمه. ما ينحسب بمبيعاتك ولا ينقص من مخزونك.'],
    [!!o.did.poster, 'علّگ لافتة المحل', 'باركود على الجامة يفتح بضاعتك كلها على موبايل الزبون.', <Go key="d" h="/shop/">اطبعها</Go>],
  ];
  return l.some((x) => !x[0]) ? l : null;
};
export function FirstDay({ q, l }: { q: Load<Open | null>; l: Step[] }) {
  const s = q.d!.shop!;
  const [busy, run] = useAct();
  const hide = useHide(q);
  const open = s.drill && !['done', 'cancel'].includes(s.drill);
  const all = l.map((x, i): Step => {
    if (i === 4) return [x[0], x[1], x[2], <PushBtn key="p" done={q.again} />];
    if (i !== 5) return x;
    if (!s.up && !open) return [x[0], x[1], 'ينفتح أول ما تطلع إلك مادة وحدة بالموقع.'];
    return [x[0], x[1], x[2], open ? <Go key="o" h={`/orders/?id=${DRILL}`}>كمّل التجربة</Go> : <Btn key="s" className="ghost sm" busy={busy} onClick={() => void run(async () => { await rpc('drill_start'); q.again(); })}>ارسلي طلب تجربة</Btn>];
  });
  return <Steps t="أول يوم بالمول" l={all} hide={hide} />;
}

/* ---------- صاحب المول ---------- */
/** شنو يمنع هذا المحل من البيع، بترتيب الشغل. فارغ = جاهز */
const gaps = (s: Shop): [string, string][] => {
  const l: [boolean, string, string][] = [
    [!s.live, 'مخفي من الموقع', ''],
    [!s.acct, 'بلا حساب', ''],
    [!!s.acct && !s.seen, 'صاحبه بعده ما دخل اللوحة', 'ادخل للوحة وغيّر كلمة السر'],
    [!!s.miss.length, `ناقص ${s.miss.map((k) => MISS[k]).join(' و')}`, `كمّل معلومات المحل: ${s.miss.map((k) => MISS[k]).join('، ')}`],
    [!s.goods, 'بلا بضاعة', 'نزّل بضاعتك، ملف إكسل كامل أو مادة مادة'],
    [s.goods > 0 && !s.up && s.bare < s.goods, 'كل بضاعته مخفية', 'طلّع بضاعتك من الإخفاء'],
    [s.bare > 0, `${nGoods(s.bare)} بلا صورة`, 'صوّر المواد اللي بلا صورة'],
    [!s.drilled, 'ما جرّب طلب', 'خلّص طلب التجربة'],
    [!s.push, 'ما شغّل الإشعار', 'شغّل إشعار الطلب على موبايلك من «حسابي»'],
  ];
  return l.filter((x) => x[0]).map(([, a, b]) => [a, b]);
};
/** جاهز يبيع: اسمه كامل، بضاعته طالعة، وجرّب طلب. الإشعار والصور الباقية ما توگفه */
const ready = (s: Shop): boolean => s.live && !!s.acct && !!s.seen && !s.miss.length && s.up > 0 && s.drilled;
export const bossLeft = (o: Open | null, mfa: boolean): Step[] | null => {
  if (!o?.shops || o.did.hide) return null;
  const real = o.shops.length;
  const l: Step[] = [
    [!!o.contact, 'حط رقم المول', 'الزبون يتصل عليه من صفحة الدعم وآخر كل صفحة.', <Go key="a" h="/site/">حطه</Go>],
    [o.push, 'شغّل الإشعار على موبايلك', 'كل طلب جديد يوصلك حتى واللوحة مسدودة. افتح اللوحة من موبايلك وشغّله من هناك.'],
    [mfa, 'شغّل الدخول بخطوتين', 'حسابك يفتح كل شي: الفلوس والزبائن والمحلات. كود من موبايلك يحميه حتى لو انعرفت كلمة السر.', <Go key="g" h="/me/#two">شغّله</Go>],
    [!!o.rules, 'ثبّت شروط الإرجاع', 'كم يوم يكدر الزبون يرجّع، ومنو يتحمل التوصيل. تنكتب بصفحة الإرجاع والموقع يلتزم بيها.', <Go key="r" h="/rules/">ثبّتها</Go>],
    [!!o.cut, 'حدد عمولة المول', 'حتى الطلب الأول ينحسب صح. إذا بلا عمولة بالبداية، ثبّتها 0.', <Go key="m" h="/money/">حددها</Go>],
    [real > 0, 'افتح أول محل حقيقي', 'اسمه ومنطقته وإيميل صاحبه، وتطلع إلك كلمة سر ترسلها له.', <Go key="b" h="/shops/?id=new">افتح محل</Go>],
    [o.shops.some(ready), 'وصّل محل واحد لحد البيع', real ? 'الناقص على كل محل مكتوب تحت، بقسم «محلات بعدها تتجهّز».' : 'يدخل اللوحة، ينزّل بضاعته، ويخلّص طلب تجربة.'],
    [!o.demo, 'شيل محلات النموذج', `${nDemo(o.demo ?? 0)} بعدها تطلع بالموقع. شيلها من يجهز أول محل حقيقي.`, <Go key="c" h="/shops/">المحلات</Go>],
    [!!o.did.backup, 'نزّل نسخة احتياطية', 'ملف بيه كل المحلات والبضاعة والطلبات. احفظه بجهازك.', <Go key="d" h="/watch/">نزّلها</Go>],
  ];
  return l.some((x) => !x[0]) ? l : null;
};
export function Launch({ q, l }: { q: Load<Open | null>; l: Step[] }) {
  const hide = useHide(q);
  return <Steps t="قبل ما تفتح المول" l={l.map((x, i): Step => (i === 1 ? [x[0], x[1], x[2], <PushBtn key="p" done={q.again} />] : x))} hide={hide} />;
}
/** محلات حقيقية بعدها ما جاهزة: شنو ناقصها، وتذكير بواتساب مكتوب جاهز */
export function Pending({ q }: { q: Load<Open | null> }) {
  const [busy, run] = useAct();
  const l = (q.d?.shops ?? []).filter((s) => !ready(s));
  if (!l.length) return null;
  const text = (s: Shop): string => {
    const t = gaps(s).flatMap(([, b]) => (b ? [b] : []));
    return `هلا، ${s.name}\nباقي على محلك حتى يبدي يبيع بـZIRU MALL:\n${t.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nاللوحة: ${location.origin}${process.env.NEXT_PUBLIC_PANEL}/`;
  };
  return (
    <section>
      <h2 className="h2">محلات بعدها تتجهّز</h2>
      <ul className="pend">
        {l.map((s) => (
          <li key={s.id}>
            <div>
              <b>
                <Link href={`/shops/?id=${s.id}`}>{s.name}</Link>
              </b>
              <p>{gaps(s).map(([a]) => a).join('، ')}</p>
            </div>
            <div className="row">
              {s.acct && s.up && !s.drilled ? (
                <Btn className="ghost sm" busy={busy} onClick={() => void run(async () => { await rpc('drill_start', { sid: s.id }); q.again(); }, `وصل طلب التجربة إلى ${s.name}`)}>
                  ارسله طلب تجربة
                </Btn>
              ) : null}
              {s.acct && s.phone ? (
                <a className="btn ghost sm" href={`${wa(s.phone)}?text=${encodeURIComponent(text(s))}`} target="_blank" rel="noopener noreferrer">
                  <Icon n="chat" />
                  ذكّره
                </a>
              ) : null}
              {s.acct ? null : <Go h={`/shops/?id=${s.id}`}>سويله حساب</Go>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
