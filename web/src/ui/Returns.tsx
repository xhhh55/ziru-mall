'use client';
// الإرجاع من جهة الزبون: يختار المادة والسبب، ويصوّر، ويتابع الجواب على نفس الطلب
import Link from 'next/link';
import { useState } from 'react';
import { day, fmt, qty } from '@/lib/base';
import { askReturn, stopReturn, toast } from '@/lib/engine';
import type { Order, Return, Why } from '@/lib/types';
import { Sheet, Stepper } from './bits';
import { Photos } from './Photos';

const WHYS: [Why, string][] = [
  ['broken', 'مكسورة أو خربانة'],
  ['wrong', 'مو اللي طلبته'],
  ['less', 'ناقصة'],
  ['mind', 'غيّرت رأيي'],
  ['other', 'سبب ثاني'],
];
const BAD: Record<string, string> = {
  ret_late: 'خلصت مدة الإرجاع لهذا الطلب. راسل الدعم إذا عندك مشكلة.',
  ret_open: 'عندك طلب إرجاع مفتوح على نفس الطلب.',
  ret_more: 'الكمية أكثر من اللي باقي عندك.',
  many: 'وصلت حد طلبات الإرجاع على هذا الطلب. راسل الدعم.',
  why: 'اكتب شنو المشكلة.',
  pics: 'صورة ما انقبلت. شيلها وجرّب غيرها.',
  denied: 'ما نلكى هذا الطلب بجهازك.',
  late: 'المحل خلّص هذا الإرجاع قبل شوية.',
};
const bad = (e: unknown): string => BAD[(e as { code?: string }).code ?? ''] ?? 'ما انرسل. تأكد من الاتصال وجرّب مرة ثانية.';
const left = (o: Order, n: number): number => +((o.items[n - 1]?.q ?? 0) - (o.gone?.[n] ?? 0)).toFixed(3);
/** المدة مفتوحة، وماكو طلب ثاني مفتوح، وباقي شي يرجع */
export const canReturn = (o: Order): boolean =>
  o.status === 'done' && !o.local && !!o.till && o.till > Date.now() && !o.rets?.some((r) => r.st === 'new' || r.st === 'ok') && o.items.some((_, i) => left(o, i + 1) > 0);

export function AskReturn({ o, close }: { o: Order; close: () => void }) {
  const list = o.items.map((x, i) => ({ x, n: i + 1, max: left(o, i + 1) })).filter((r) => r.max > 0);
  const [q, setQ] = useState<Record<number, number>>(list.length === 1 ? { [list[0]!.n]: list[0]!.max } : {});
  const [why, setWhy] = useState<Why | ''>('');
  const [note, setNote] = useState('');
  const [pics, setPics] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const mind = !!o.mind && o.mind > Date.now();
  const need = why === 'less' || why === 'other';
  const send = (): void => {
    const items = list.flatMap((r) => (q[r.n] ? [{ n: r.n, q: q[r.n]! }] : []));
    if (!items.length) return setErr('اختار المادة اللي ترجعها.');
    if (!why) return setErr('اختار السبب.');
    if (need && note.trim().length < 3) return setErr('اكتب شنو المشكلة.');
    setErr('');
    setBusy(true);
    askReturn(o, why, note.trim(), items, pics)
      .then(() => {
        toast('وصل طلب الإرجاع');
        close();
      })
      .catch((e: unknown) => setErr(bad(e)))
      .finally(() => setBusy(false));
  };
  return (
    <Sheet title="شنو ترجّع؟" close={close}>
      <ul className="rpick">
        {list.map(({ x, n, max }) => (
          <li key={n} data-on={q[n] ? '' : undefined}>
            <label className="chk">
              <input type="checkbox" checked={!!q[n]} onChange={(e) => setQ({ ...q, [n]: e.target.checked ? max : 0 })} />
              {x.n}
            </label>
            {q[n] ? max > 1 ? <Stepper v={q[n]!} label={`كم ترجّع من ${x.n}`} set={(v) => setQ({ ...q, [n]: Math.min(max, v) })} /> : null : <small>{qty(max, x.u)}</small>}
          </li>
        ))}
      </ul>
      <fieldset>
        <legend>السبب</legend>
        <div className="chips">
          {WHYS.filter(([k]) => k !== 'mind' || mind).map(([k, t]) => (
            <button type="button" key={k} aria-pressed={why === k} onClick={() => { setWhy(k); setErr(''); }}>
              {t}
            </button>
          ))}
        </div>
      </fieldset>
      {why === 'mind' ? <p className="note">لازم تكون بعبوتها وما مستعملة. المقصوص على قياسك والصبغ المخلوط بلونك ما يرجعون.</p> : null}
      <label>
        {need ? 'شنو المشكلة؟' : 'تفاصيل، اختياري'}
        <textarea rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div>
        <p className="flab">صورة المشكلة{why === 'broken' || why === 'wrong' ? '، تخلي الجواب أسرع' : '، اختياري'}</p>
        <Photos pics={pics} set={setPics} max={3} />
      </div>
      {err ? (
        <p className="warn" role="alert">
          {err}
        </p>
      ) : null}
      <button type="button" className="btn y wide" disabled={busy} onClick={send}>
        {busy ? 'يرسل…' : 'أرسل طلب الإرجاع'}
      </button>
      <p className="note">
        {o.till ? `تكدر ترجّع لحد ${day(o.till)}. ` : ''}
        <Link href="/legal/returns/">شروط الإرجاع</Link>
      </p>
    </Sheet>
  );
}

const say = (r: Return): string =>
  r.st === 'new'
    ? 'وصل المحل طلبك، وننتظر جوابه.'
    : r.st === 'ok'
      ? 'انقبل الإرجاع. المحل يتصل بيك حتى يستلم المادة.'
      : r.st === 'no'
        ? `انرفض الإرجاع${r.say ? `: ${r.say}` : ''}`
        : r.how === 'swap'
          ? 'تبدلت المادة وانتهى الإرجاع.'
          : `رجعلك ${fmt(r.paid)} د.ع وانتهى الإرجاع.`;

/** شصار بالإرجاع، تحت الطلب نفسه */
export function Rets({ o }: { o: Order }) {
  const [busy, setBusy] = useState(false);
  const l = (o.rets ?? []).filter((r) => r.st !== 'off');
  if (!l.length) return null;
  return (
    <div className="rets">
      {l.map((r) => (
        <section key={r.id} data-s={r.st}>
          <h3>إرجاع {r.items.map((i) => `${qty(i.q, i.u)} ${i.name}`).join('، ')}</h3>
          <p>{say(r)}</p>
          {r.st === 'new' || r.st === 'ok' ? (
            <button
              type="button"
              className="lnk"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                stopReturn(r.id)
                  .then(() => toast('بطّلت الإرجاع'))
                  .catch((e: unknown) => toast(bad(e)))
                  .finally(() => setBusy(false));
              }}
            >
              بطّل الإرجاع
            </button>
          ) : r.st === 'no' ? (
            <Link className="lnk" href={`/support/?o=${o.id}`}>
              تشوف إلك حق؟ راسل الإدارة
            </Link>
          ) : null}
        </section>
      ))}
    </div>
  );
}
