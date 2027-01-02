'use client';
// إشعار العروض: صاحب المول يكتبه مرة، ويوصل لكل زبون طلب إشعار العروض على موبايله. مرة باليوم بس
import { useState } from 'react';
import { fmt } from '@/lib/base';
import { Mark } from '@/ui/Logo';
import { beat, useAct, useApp, useLate, useLoad } from '~/lib/app';
import { ago, shops } from '~/lib/data';
import { Oops, rpc } from '~/lib/db';
import { ask, Btn, Empty, Field, Head, Seg, Wait } from './kit';
import { goName, GoPick } from './Ads';

type Who = 'all' | 'never' | 'bought' | 'idle';
type Aim = { who?: Who; shop?: string; side?: 'k' | 'r' };
interface Camp {
  id: number;
  t: string;
  b: string;
  go: string;
  who: Aim;
  n: number;
  ok: number;
  gone: number;
  at: number;
  done: boolean;
  stuck: boolean;
}
interface Desk {
  all: number;
  /** متى يصير ترسل مرة ثانية */
  next: number | null;
  list: Camp[];
}
const WHO: [Who, string][] = [
  ['all', 'الكل'],
  ['never', 'بعدهم ما اشتروا'],
  ['bought', 'اشتروا قبل'],
  ['idle', 'غايبين من 45 يوم'],
];
const dev = (n: number): string => (n === 1 ? 'جهاز واحد' : n === 2 ? 'جهازين' : n <= 10 ? `${fmt(n)} أجهزة` : `${fmt(n)} جهاز`);
const weekday = (t: number): string => new Date(t).toLocaleDateString('ar-IQ', { timeZone: 'Asia/Baghdad', weekday: 'long' });
const clock = (t: number): string => new Date(t).toLocaleTimeString('ar-IQ-u-nu-latn', { timeZone: 'Asia/Baghdad', hour: 'numeric', minute: '2-digit' });
const hour = (): number => Number(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Baghdad', hour: '2-digit', hour12: false }));

export function News() {
  const { v } = useApp();
  const [t, setT] = useState('');
  const [b, setB] = useState('');
  const [go, setGo] = useState('');
  const [who, setWho] = useState<Who>('all');
  const [shop, setShop] = useState('');
  const [side, setSide] = useState<'' | 'k' | 'r'>('');
  const [busy, run] = useAct();
  const q = useLoad(() => rpc<Desk>('news_desk'), [v.notes]);
  const sl = useLoad(shops, [v.shops]);
  const aim: Aim = { who, ...(shop ? { shop } : {}), ...(side ? { side } : {}) };
  const key = useLate(JSON.stringify(aim), 200);
  const size = useLoad(() => rpc<number>('news_size', { w: JSON.parse(key) as Aim }), [key, q.d?.all]);
  const ready = t.trim().length > 2 && b.trim().length > 2 && !!go;
  const body = (x: Record<string, unknown>): Record<string, unknown> => ({ c: { t: t.trim(), b: b.trim(), go, who: aim, ...x } });
  const aimText = (a: Aim): string => [WHO.find(([k]) => k === (a.who ?? 'all'))?.[1], a.shop ? `زبائن ${sl.d?.find((s) => s.id === a.shop)?.name ?? 'محل'}` : '', a.side ? (a.side === 'k' ? 'الكرخ' : 'الرصافة') : ''].filter(Boolean).join('، ');
  const send = async (): Promise<void> => {
    const h = hour();
    if (!(await ask({ t: `ترسله لـ${dev(size.d ?? 0)}؟`, say: `${h >= 22 || h < 9 ? 'الوقت هسه متأخر ببغداد، والإشعار يزعج الناس. الأحسن بين 10 الصبح و9 بالليل. ' : ''}من ينرسل ما يرجع، والإشعار الجاي بعد 20 ساعة.`, yes: 'أرسله' }))) return;
    await run(async () => {
      await rpc('send_news', body({}));
      setT('');
      setB('');
      setGo('');
      q.again();
    }, 'بدأ الإرسال');
  };
  return (
    <>
      <Head t="إشعار للزبائن" say="يوصل بس للي طلب إشعار العروض من الموقع. الأحسن مرتين بالأسبوع بالكثير، حتى ما يسدّونه." />
      <div className="nws">
        <div className="form">
          <Field t="العنوان" say={`${fmt(t.length)} من 60`}>
            <input value={t} maxLength={60} placeholder="تنزيلات الكاشي لحد الجمعة" onChange={(e) => setT(e.target.value)} />
          </Field>
          <Field t="الكلام" say={`${fmt(b.length)} من 160`}>
            <textarea rows={3} maxLength={160} value={b} placeholder="بورسلين 60×60 من 9,500 للمتر، عند 4 محلات" onChange={(e) => setB(e.target.value)} />
          </Field>
          <Field t="من يضغط عليه يروح إلى">
            <GoPick v={go} set={setGo} shops={sl.d ?? []} />
          </Field>
          <fieldset className="fld">
            <legend>لمنو</legend>
            <Seg l={WHO} v={who} set={setWho} label="لمنو" wrap />
          </fieldset>
          <div className="two">
            <Field t="زبائن محل">
              <select value={shop} onChange={(e) => setShop(e.target.value)}>
                <option value="">أي محل</option>
                {sl.d?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field t="الجهة">
              <select value={side} onChange={(e) => setSide(e.target.value as '' | 'k' | 'r')}>
                <option value="">بغداد كلها</option>
                <option value="k">الكرخ</option>
                <option value="r">الرصافة</option>
              </select>
            </Field>
          </div>
          {side ? <p className="mut">الجهة تنعرف من آخر طلب، فاللي بعده ما اشترى ما يدخل هنا.</p> : null}
        </div>
        <aside>
          <div className="ph" aria-hidden="true">
            <span>
              <Mark />
            </span>
            <div>
              <b>{t.trim() || 'العنوان'}</b>
              <p>{b.trim() || 'الكلام اللي تكتبه يطلع هنا مثل ما يطلع بموبايل الزبون'}</p>
              <small>ZIRU MALL، هسه</small>
            </div>
          </div>
          <dl>
            <dt>يوصل إلى</dt>
            <dd aria-live="polite">{size.err ? '؟' : size.d === null ? '…' : dev(size.d)}</dd>
          </dl>
          {q.d ? <p className="mut">{q.d.all ? `${dev(q.d.all)} طلبوا إشعار العروض لحد هسه.` : 'بعد محد طلب إشعار العروض. الزبون يشغّله من صفحة العروض أو من حسابه بالموقع.'}</p> : null}
          <Btn y busy={busy} disabled={!ready || !size.d || !!q.d?.next} onClick={() => void send()}>
            أرسله
          </Btn>
          <Btn
            className="ghost"
            busy={busy}
            disabled={t.trim().length < 3 || b.trim().length < 3}
            onClick={() =>
              void run(async () => {
                if (!go) throw new Oops('اختار وين يودّي أول');
                await rpc('send_news', body({ try: true }));
                beat('notes');
              }, 'انرسل لأجهزتك إنت')
            }
          >
            جرّبه على موبايلي
          </Btn>
          {q.d?.next ? <p className="bar">انرسل واحد قبل شوية. الجاي يصير {weekday(q.d.next)} الساعة {clock(q.d.next)}.</p> : null}
        </aside>
      </div>
      <h2 className="h2">اللي انرسل</h2>
      <Wait q={q}>
        {(d) =>
          d.list.length ? (
            <ul className="acc nwl">
              {d.list.map((c) => (
                <li key={c.id}>
                  <div className="nm">
                    <b>{c.t}</b>
                    <small>{c.b}</small>
                    <small>
                      {ago(c.at)}، {aimText(c.who)}، يودّي إلى {goName(c.go, sl.d ?? [])}
                    </small>
                  </div>
                  {c.stuck ? (
                    <Btn className="ghost sm" busy={busy} onClick={() => void run(async () => { await rpc('news_more', { cid: c.id }); q.again(); }, 'كمّل الإرسال')}>
                      وگف بالنص، كمّله
                    </Btn>
                  ) : (
                    <span className="tag" data-s={c.done ? 'done' : 'new'}>
                      {c.done ? 'انرسل' : 'ينرسل هسه'}
                    </span>
                  )}
                  <p className="hold">
                    {fmt(c.ok)} من {fmt(c.n)}
                    <small>{c.gone ? `وصل، و${fmt(c.gone)} شالوا الموقع` : 'وصل للجهاز'}</small>
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty t="بعد ما انرسل إشعار" say="جرّبه على موبايلك أول، وبعدين أرسله." />
          )
        }
      </Wait>
    </>
  );
}
