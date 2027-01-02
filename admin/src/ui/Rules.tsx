'use client';
// شروط المول ونصوصه القانونية: اللي يثبته صاحب المول هنا ينكتب بصفحات الموقع ويمشي على القاعدة نفسها
import { useEffect, useState } from 'react';
import { asset, fmt, obj, str } from '@/lib/base';
import type { Config, Rules } from '@/lib/config';
import { lawDump, lawParse, LAWS, lawText, type LawKey } from '@/lib/legal';
import { useAct, useApp, useLoad } from '~/lib/app';
import { ask, Btn, Field, Head, Num, Seg, Sheet, Switch, Wait } from './kit';
import { siteGet, siteSet } from './Ads';
import { siteAll } from '~/lib/data';
import { Icon } from './Icon';

type Texts = Partial<Record<LawKey, { own: string; at: number }>>;
const load = async (): Promise<{ c: Config; t: Texts }> => {
  const [c, l] = await Promise.all([siteAll(), siteGet('legal')]);
  return { c, t: Object.fromEntries(LAWS.flatMap(([k]) => { const x = obj(l[k]); return x.own ? [[k, { own: str(x.own, 30_000), at: Number(x.at) || 0 }]] : []; })) };
};
export function RulesPage() {
  const { v } = useApp();
  const q = useLoad(load, [v.site]);
  const [at, setAt] = useState<LawKey | null>(null);
  return (
    <>
      <Head t="الشروط والنصوص" say="اللي تثبته هنا ينكتب بصفحات الموقع، والموقع نفسه يلتزم بيه." />
      <Wait q={q}>
        {(d) => (
          <div className="narrow">
            <Terms c={d.c} again={q.again} />
            <section className="sec">
              <h3>صفحات الموقع</h3>
              <p className="mut">النص الجاهز مكتوب على اللي يسويه الموقع فعلاً. خلي محامي يراجعه قبل الافتتاح، وإذا غيّر شي الصق نصه هنا.</p>
              <ul className="acc laws2">
                {LAWS.map(([k, t]) => (
                  <li key={k}>
                    <div className="nm">
                      <button type="button" className="cover" onClick={() => setAt(k)}>
                        {t}
                      </button>
                    </div>
                    <span className="tag" data-s={d.t[k] ? 'ship' : undefined}>
                      {d.t[k] ? 'نصك' : 'الجاهز'}
                    </span>
                    <a className="ib" href={asset(`legal/${k}/`)} target="_blank" rel="noopener" aria-label={`شوف ${t} بالموقع`}>
                      <Icon n="eye" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
            {at ? <Text k={at} d={d} onClose={() => setAt(null)} saved={q.again} /> : null}
          </div>
        )}
      </Wait>
    </>
  );
}
const keep = (r: Rules): Record<string, unknown> => ({ ...r });
function Terms({ c, again }: { c: Config; again: () => void }) {
  const [f, setF] = useState(c.rules);
  const [busy, run] = useAct();
  useEffect(() => setF(c.rules), [c]);
  const same = JSON.stringify(f) === JSON.stringify(c.rules);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          await siteSet('rules', keep({ ...f, name: f.name.trim(), lic: f.lic.trim(), at: Date.now() }));
          again();
        }, 'تثبتت الشروط');
      }}
    >
      <section className="sec form">
        <h3>الإرجاع</h3>
        <Field t="وصلت مكسورة أو غلط: كم يوم يكدر يرجّع" say={f.fault ? `زر الإرجاع ينسد على الزبون بعد ${fmt(f.fault)} يوم من الاستلام.` : 'فارغ: الصفحة ما تذكر مدة، والزر يبقى 30 يوم.'}>
          <Num v={f.fault} set={(n) => setF({ ...f, fault: n || null })} max={60} unit="يوم" />
        </Field>
        <Field t="غيّر رأيه والمادة سليمة: كم يوم" say={f.back ? 'المقصوص على القياس والمخلوط بلون ما يشملهم.' : 'فارغ أو 0: باتفاق ويا المحل بس، وما يطلع للزبون كسبب.'}>
          <Num v={f.back} set={(n) => setF({ ...f, back: n })} max={60} unit="يوم" />
        </Field>
        {f.back ? (
          <div className="fld">
            <span>رجعة السليمة على حساب منو؟</span>
            <Seg
              l={[
                ['', 'ما ينذكر'],
                ['buyer', 'الزبون'],
                ['shop', 'المحل'],
              ]}
              v={f.pay}
              set={(pay) => setF({ ...f, pay })}
              label="أجرة رجعة المادة السليمة"
            />
          </div>
        ) : null}
        <div className="fld" data-row>
          <span>
            ترجع أجرة التوصيل إذا الغلط من المحل
            <small>وعد ينكتب للزبون، وينحسب وحده من تسد المرتجع</small>
          </span>
          <Switch on={f.fee} label="ترجع أجرة التوصيل إذا الغلط من المحل" set={(fee) => setF({ ...f, fee })} />
        </div>
        <Field t="خلال كم يوم ترجع الفلوس" say="من يستلم المحل المادة. فارغ: الصفحة ما تذكر مدة.">
          <Num v={f.days} set={(n) => setF({ ...f, days: n || null })} max={60} unit="يوم" />
        </Field>
      </section>
      <section className="sec form">
        <h3>الجهة</h3>
        <Field t="الاسم القانوني" say="مثل ما مكتوب بالإجازة. يطلع بالخصوصية والشروط.">
          <input maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field t="رقم الإجازة" say="إجازة التجارة الإلكترونية من وزارة التجارة، إذا صدرت. فارغ: ما يطلع شي.">
          <input maxLength={40} value={f.lic} onChange={(e) => setF({ ...f, lic: e.target.value })} />
        </Field>
      </section>
      <div className="stick">
        <Btn type="submit" y busy={busy} disabled={same}>
          ثبّتها
        </Btn>
        {same ? null : (
          <Btn className="ghost" onClick={() => setF(c.rules)}>
            رجّعها
          </Btn>
        )}
      </div>
    </form>
  );
}
function Text({ k, d, onClose, saved }: { k: LawKey; d: { c: Config; t: Texts }; onClose: () => void; saved: () => void }) {
  const ready = lawDump(lawText(k, d.c.rules, d.c.contact));
  const now = d.t[k]?.own ?? ready;
  const [t, setT] = useState(now);
  const [busy, run] = useAct();
  const title = LAWS.find((x) => x[0] === k)![1];
  const put = (own: string | null): Promise<boolean> =>
    run(async () => {
      const all: Texts = { ...d.t };
      if (own) all[k] = { own, at: Date.now() };
      else delete all[k];
      await siteSet('legal', all);
      await siteSet('rules', keep({ ...d.c.rules, own: Object.keys(all), at: d.c.rules.at || Date.now() }));
      saved();
      onClose();
    }, own ? 'انعرض نصك بالموقع' : 'رجع النص الجاهز');
  return (
    <Sheet
      title={title}
      say={d.t[k] ? 'نصك إنت. ما يتغير ويا الشروط فوگ.' : 'النص الجاهز. إذا غيّرت بيه يصير نصك، وما يتحدث وحده بعد.'}
      wide
      onClose={onClose}
      dirty={t !== now}
      foot={
        <>
          <Btn y busy={busy} disabled={t.trim() === now.trim() || !lawParse(t).length} onClick={() => void put(t.trim())}>
            اعرض هذا النص
          </Btn>
          {d.t[k] ? (
            <Btn className="ghost" busy={busy} onClick={async () => { if (await ask({ t: 'ترجع النص الجاهز؟', say: 'نصك ينمسح.', yes: 'رجّعه', bad: true })) void put(null); }}>
              رجّع الجاهز
            </Btn>
          ) : null}
        </>
      }
    >
      <Field t="النص" say="العنوان يبدي بـ## والبند يبدي بـ- وكل فقرة بسطر.">
        <textarea className="lawt" rows={24} maxLength={30000} value={t} onChange={(e) => setT(e.target.value)} />
      </Field>
    </Sheet>
  );
}
