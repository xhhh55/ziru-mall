'use client';
// المراقبة: هل النسخة انعملت، هل الخادم يجاوب، كم باقي مساحة، وشنو خرب عند الناس
import Link from 'next/link';
import { type ReactNode } from 'react';
import { cnt, fmt, when } from '@/lib/base';
import { beat, toast, useAct, useApp, useLoad } from '~/lib/app';
import { ago, bday, save } from '~/lib/data';
import { accounts, db, rpc } from '~/lib/db';
import { ask, Btn, Empty, Head, Wait } from './kit';
import { Icon } from './Icon';

interface Oops {
  id: number;
  src: 'site' | 'panel' | 'server' | 'night';
  msg: string;
  page: string;
  stack: string;
  ua: string;
  ver: string;
  n: number;
  first: number;
  last: number;
  done: boolean;
}
interface Look {
  oops: Oops[];
  backups: { name: string; at: number; size: number; rows: number }[];
  mine: number | null;
  night: { on: boolean; last: number | null } | null;
  net: boolean;
  db: number;
  files: number;
  nfiles: number;
  mfa: boolean;
  bare: number;
}
const SRC: Record<Oops['src'], string> = { site: 'الموقع', panel: 'اللوحة', server: 'الخادم', night: 'شغل الليل' };
/** حد الخطة المجانية */
const DB = 500 * 1024 ** 2;
const FILES = 1024 ** 3;
const DAY = 864e5;
const size = (n: number): string => (n < 1024 ** 2 ? `${fmt(Math.max(1, Math.round(n / 1024)))} كيلوبايت` : `${fmt(Math.round((n / 1024 ** 2) * 10) / 10)} ميغا`);

/** الدوال على الخادم: كل وحدة تنسأل سؤال ما يغيّر شي */
async function ping(): Promise<string[]> {
  const bad: string[] = [];
  const say = async (t: string, f: () => PromiseLike<unknown>): Promise<void> => {
    try {
      await f();
    } catch {
      bad.push(t);
    }
  };
  const call = (n: string, b: Record<string, unknown>) => async (): Promise<void> => {
    const r = await db().functions.invoke(n, { body: b });
    if (r.error) throw r.error;
  };
  await Promise.all([say('الحسابات', () => accounts({ do: 'team' })), say('الإشعارات', call('push', { do: 'key' })), say('كود دخول الزبون', call('otp', { do: 'ready' }))]);
  return bad;
}
type Row = [state: 'ok' | 'warn' | 'bad', t: string, say: ReactNode, act?: ReactNode];
const SAY = { ok: 'زين', warn: 'انتبه', bad: 'يحتاج حل' };

export function Watch() {
  const { v } = useApp();
  const q = useLoad(() => rpc<Look>('watch'), [v.notes]);
  const p = useLoad(ping, []);
  const [busy, run] = useAct();
  const full = (): void =>
    void run(async () => {
      save(`ziru-backup-${bday()}.json`, new Blob([JSON.stringify(await rpc('export_all'))], { type: 'application/json' }));
      await rpc('did', { k: 'backup' }).catch(() => undefined);
      q.again();
    }, 'نزلت نسخة كاملة');
  const night = (name: string): void =>
    void run(async () => {
      const r = await db().storage.from('backups').download(name);
      if (r.error) throw r.error;
      save(`ziru-${name}`, r.data);
      await rpc('did', { k: 'backup' }).catch(() => undefined);
      q.again();
    }, 'نزلت النسخة');
  const shut = (one?: number): void =>
    void run(async () => {
      await rpc('oops_done', one ? { one } : {});
      q.again();
      beat();
    }, one ? undefined : 'انسدت كلها. إذا رجع واحد منها يطلع من جديد');

  const rows = (d: Look): Row[] => {
    const b = d.backups[0];
    const late = b ? Date.now() - b.at > 50 * 36e5 : false;
    const room = (n: number, max: number): Row[0] => (n > max * 0.95 ? 'bad' : n > max * 0.8 ? 'warn' : 'ok');
    const of = (n: number, max: number): string => `${size(n)} من ${max === FILES ? 'غيغا' : '500 ميغا'}`;
    return [
      !d.night?.on || !d.net
        ? ['bad', 'النسخة الليلية', 'الجدولة واگفة بالقاعدة. لحد ما تنحل، نزّل نسخة بيدك كل كم يوم.']
        : !b
          ? ['warn', 'النسخة الليلية', 'أول وحدة تنعمل الليلة، الساعة 3:30.']
          : [late ? 'bad' : 'ok', 'النسخة الليلية', `آخر وحدة ${ago(b.at)}، بيها ${fmt(b.rows)} سطر`],
      [!d.mine ? 'warn' : Date.now() - d.mine > 30 * DAY ? 'warn' : 'ok', 'نسخة عندك', d.mine ? `آخر مرة نزلتها ${ago(d.mine)}` : 'بعدك ما نزلت ولا وحدة. النسخ الليلية محفوظة عند نفس الشركة، فخلي وحدة بجهازك.'],
      [d.mfa ? 'ok' : 'warn', 'حسابك', d.mfa ? 'يدخل بخطوتين' : 'كلمة السر وحدها تفتحه', d.mfa ? undefined : <Link key="m" className="btn ghost sm" href="/me/#two">شغّل الخطوتين</Link>],
      ...(d.bare ? [['warn', 'الموظفين', `${cnt(d.bare, 'موظف واحد يدخل', 'موظفين يدخلون', 'موظفين يدخلون', 'موظف يدخل')} بكلمة السر وحدها`, <Link key="t" className="btn ghost sm" href="/team/">الفريق</Link>] as Row] : []),
      p.d === null && !p.err ? ['ok', 'الخادم', 'يشيّك'] : p.d?.length || p.err ? ['bad', 'الخادم', p.err || `ما يجاوب: ${p.d!.join('، ')}`, <Btn key="p" className="ghost sm" busy={p.busy} onClick={p.again}>شيّك مرة ثانية</Btn>] : ['ok', 'الخادم', 'الحسابات والإشعارات وكود الدخول كلها تجاوب'],
      [room(d.db, DB), 'مساحة القاعدة', of(d.db, DB)],
      [room(d.files, FILES), 'مساحة الصور', `${of(d.files, FILES)}، ${fmt(d.nfiles)} ملف`],
    ];
  };
  return (
    <>
      <Head t="المراقبة" say="إذا خرب شي بالموقع أو اللوحة، تعرفه من هنا قبل ما يخابرك زبون.">
        <Btn className="ghost" i="rot" busy={q.busy} onClick={() => { q.again(); p.again(); }}>
          حدّث
        </Btn>
      </Head>
      <Wait q={q}>
        {(d) => {
          const open = d.oops.filter((x) => !x.done);
          const old = d.oops.filter((x) => x.done);
          return (
            <div className="watch">
              <ul className="states">
                {rows(d).map(([s, t, say, act]) => (
                  <li key={t} data-s={s}>
                    <Icon n={s === 'ok' ? 'ok' : 'warn'} />
                    <div>
                      <b>{t}</b>
                      <span className="vh">: {SAY[s]}. </span>
                      <p>{say}</p>
                    </div>
                    {act}
                  </li>
                ))}
              </ul>
              <section>
                <div className="h2r">
                  <h2 className="h2">الأخطاء</h2>
                  {open.length > 1 ? (
                    <button type="button" className="tx" disabled={busy} onClick={async () => { if (await ask({ t: 'كلها انحلت؟', yes: 'إي، سدها' })) shut(); }}>
                      كلها انحلت
                    </button>
                  ) : null}
                </div>
                {open.length ? <List l={open} busy={busy} done={shut} /> : <Empty t="ماكو أخطاء مفتوحة" say="أي خطأ يصير على موبايل زبون أو بالخادم ينكتب هنا، بلا اسم ولا رقم." />}
                {old.length ? (
                  <details className="olds">
                    <summary>المحلولة ({fmt(old.length)})</summary>
                    <List l={old} busy={busy} />
                  </details>
                ) : null}
              </section>
              <section>
                <h2 className="h2">النسخ الاحتياطية</h2>
                <p className="mut">كل ليلة تنحفظ نسخة بيها المحلات والبضاعة والطلبات والزبائن والحسابات. تبقى آخر 14 نسخة، ووحدة من كل شهر لسنة. صور البضاعة مو بيها، وكلمات السر هم لا: إذا رجعنا نسخة، كل حساب ياخذ كلمة سر جديدة.</p>
                <p className="mut">الملف بيه أرقام الزبائن وعناوينهم. احفظه بمكان ما يوصله غيرك.</p>
                <div className="row">
                  <Btn y i="save" busy={busy} onClick={full}>
                    نزّل نسخة هسه
                  </Btn>
                </div>
                {d.backups.length ? (
                  <ul className="devs">
                    {d.backups.map((b) => (
                      <li key={b.name}>
                        <div>
                          <b>{when(b.at)}</b>
                          <small>
                            {size(b.size)}، {fmt(b.rows)} سطر
                          </small>
                        </div>
                        <Btn className="ghost sm" i="save" busy={busy} onClick={() => night(b.name)}>
                          نزّلها
                        </Btn>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            </div>
          );
        }}
      </Wait>
    </>
  );
}
function List({ l, busy, done }: { l: Oops[]; busy: boolean; done?: (id: number) => void }) {
  return (
    <ul className="oops">
      {l.map((x) => (
        <li key={x.id}>
          <div>
            <b dir="auto">{x.msg}</b>
            <small>
              {SRC[x.src]}
              {x.page ? <bdi dir="ltr">{x.page}</bdi> : null}
              {x.ua ? <span>{x.ua}</span> : null}
              <span>{x.n > 1 ? `${cnt(x.n, 'مرة', 'مرتين', 'مرات', 'مرة')}، آخرها ${ago(x.last)}` : ago(x.last)}</span>
            </small>
            {x.stack || x.ver ? (
              <details>
                <summary>للمبرمج</summary>
                <pre dir="ltr">{[x.stack, x.ver && `version ${x.ver}`, `first ${new Date(x.first).toISOString()}`].filter(Boolean).join('\n')}</pre>
                <button type="button" className="tx" onClick={() => void import('./kit').then((k) => k.copy(JSON.stringify(x, null, 1))).then(() => toast('انّسخ'))}>
                  انسخه
                </button>
              </details>
            ) : null}
          </div>
          {done ? (
            <Btn className="ghost sm" busy={busy} onClick={() => done(x.id)}>
              انحلت
            </Btn>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
