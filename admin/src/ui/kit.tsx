'use client';
// القطع المشتركة: الورقة الجانبية، السؤال قبل الحذف، الحقول، والحالات
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { fmt, latin } from '@/lib/base';
import { hush, useApp, type Load } from '~/lib/app';
import { Icon, type IconName } from './Icon';

/* ---------- ورقة جانبية ---------- */
export function Sheet({ title, say, onClose, children, foot, wide, dirty }: { title: ReactNode; say?: ReactNode; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean; dirty?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const shut = async (): Promise<void> => {
    if (dirty && !(await ask({ t: 'تطلع بلا حفظ؟', say: 'اللي غيّرته بهالورقة يروح.', yes: 'اطلع', bad: true }))) return;
    onClose();
  };
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="sheet"
      data-wide={wide || undefined}
      aria-labelledby={id}
      onCancel={(e) => {
        /* سدّ نافذة اختيار الصورة يطلع بنفس الحدث، وهو مو سدّ للورقة */
        if (e.target !== ref.current) return;
        e.preventDefault();
        void shut();
      }}
      onPointerDown={(e) => {
        if (e.target === ref.current) void shut();
      }}
    >
      <div>
        <header>
          <div>
            <h2 id={id}>{title}</h2>
            {say ? <p>{say}</p> : null}
          </div>
          <button type="button" className="ib" aria-label="سد" onClick={() => void shut()}>
            <Icon n="x" />
          </button>
        </header>
        <div className="body">{children}</div>
        {foot ? <footer>{foot}</footer> : null}
      </div>
    </dialog>
  );
}

/* ---------- سؤال قبل الشي اللي ما يرجع ---------- */
interface Q {
  t: string;
  say?: ReactNode;
  yes: string;
  no?: string;
  bad?: boolean;
  /** يطلب كتابة: عنوان الخانة */
  field?: string;
  /** أجوبة جاهزة */
  quick?: string[];
  need?: boolean;
  done: (v: string | null) => void;
}
let cur: Q | null = null;
const qs = new Set<() => void>();
const put = (q: Q | null): void => {
  cur = q;
  for (const f of qs) f();
};
/** null = لا. نص فارغ = إي بلا كتابة */
export const askText = (q: Omit<Q, 'done'>): Promise<string | null> => new Promise((done) => put({ ...q, done }));
export const ask = async (q: Omit<Q, 'done' | 'field'>): Promise<boolean> => (await askText(q)) !== null;
export function Asker() {
  const q = useSyncExternalStore(
    (f) => {
      qs.add(f);
      return () => qs.delete(f);
    },
    () => cur,
    () => null,
  );
  return q ? <Ask key={q.t} q={q} /> : null;
}
function Ask({ q }: { q: Q }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [v, setV] = useState('');
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  const end = (r: string | null): void => {
    put(null);
    q.done(r);
  };
  return (
    <dialog
      ref={ref}
      className="ask"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        end(null);
      }}
    >
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          if (!q.need || v.trim()) end(v.trim());
        }}
      >
        <h2 id={id}>{q.t}</h2>
        {q.say ? <p>{q.say}</p> : null}
        {q.quick ? (
          <div className="seg wrap">
            {q.quick.map((t) => (
              <button type="button" key={t} aria-pressed={v === t} onClick={() => setV(t)}>
                {t}
              </button>
            ))}
          </div>
        ) : null}
        {q.field ? (
          <Field t={q.field}>
            <textarea rows={2} maxLength={150} value={v} onChange={(e) => setV(e.target.value)} />
          </Field>
        ) : null}
        <footer>
          <button className={`btn ${q.bad ? 'red' : 'y'}`} disabled={!!q.need && !v.trim()}>
            {q.yes}
          </button>
          <button type="button" className="btn ghost" onClick={() => end(null)}>
            {q.no ?? 'لا'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

/* ---------- الحقول ---------- */
export const Field = ({ t, say, children, row }: { t: ReactNode; say?: ReactNode; children: ReactNode; row?: boolean }) => (
  <label className="fld" data-row={row || undefined}>
    <span>{t}</span>
    {children}
    {say ? <small>{say}</small> : null}
  </label>
);
/** رقم: يقبل أرقام عربية وفواصل، والفارغ null */
export function Num({ v, set, dec, ph, max, label, unit }: { v: number | null; set: (n: number | null) => void; dec?: boolean; ph?: string; max?: number; label?: string; unit?: string }) {
  const show = (n: number | null): string => (n == null ? '' : n.toLocaleString('en-US', { maximumFractionDigits: 3 }));
  const [t, setT] = useState(show(v));
  const last = useRef(v);
  useEffect(() => {
    if (v !== last.current) {
      last.current = v;
      setT(show(v));
    }
  }, [v]);
  return (
    <span className="num">
      <input
        type="text"
        dir="ltr"
        inputMode={dec ? 'decimal' : 'numeric'}
        value={t}
        placeholder={ph}
        aria-label={label}
        onChange={(e) => {
          const c = latin(e.target.value).replace(dec ? /[^\d.]/g : /\D/g, '');
          const n = c === '' || c === '.' ? null : Math.min(max ?? 1e10, Number(c) || 0);
          last.current = n;
          setT(c === '' ? '' : dec ? c : n!.toLocaleString('en-US'));
          set(n);
        }}
        onBlur={() => setT(show(last.current))}
      />
      {unit ? <i>{unit}</i> : null}
    </span>
  );
}
export const Switch = ({ on, set, label, busy }: { on: boolean; set: (v: boolean) => void; label: string; busy?: boolean }) => (
  <button type="button" role="switch" className="sw" aria-checked={on} aria-label={label} disabled={busy} onClick={() => set(!on)}>
    <i />
  </button>
);
export function Seg<K extends string>({ l, v, set, label, wrap }: { l: readonly (readonly [K, ReactNode, number?])[]; v: K; set: (k: K) => void; label: string; wrap?: boolean }) {
  return (
    <div className={wrap ? 'seg wrap' : 'seg'} role="group" aria-label={label}>
      {l.map(([k, t, n]) => (
        <button type="button" key={k} aria-pressed={k === v} onClick={() => set(k)}>
          {t}
          {n ? <b>{fmt(n)}</b> : null}
        </button>
      ))}
    </div>
  );
}
/** بحث */
export const Seek = ({ v, set, ph }: { v: string; set: (v: string) => void; ph: string }) => (
  <label className="seek">
    <Icon n="find" />
    <input type="search" value={v} placeholder={ph} aria-label={ph} maxLength={40} onChange={(e) => set(e.target.value)} />
  </label>
);
export const Btn = ({ i, children, busy, y, ...p }: { i?: IconName; busy?: boolean; y?: boolean; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" {...p} className={`btn ${y ? 'y' : ''} ${p.className ?? ''}`} disabled={p.disabled || busy} aria-busy={busy || undefined}>
    {i ? <Icon n={i} /> : null}
    {children}
  </button>
);

/* ---------- الصفحة ---------- */
export const Head = ({ t, say, children }: { t: ReactNode; say?: ReactNode; children?: ReactNode }) => (
  <header className="head">
    <div>
      <h1>{t}</h1>
      {say ? <p>{say}</p> : null}
    </div>
    {children ? <div className="acts">{children}</div> : null}
  </header>
);
export const Empty = ({ t, say, children }: { t: string; say?: ReactNode; children?: ReactNode }) => (
  <div className="empty">
    <b>{t}</b>
    {say ? <p>{say}</p> : null}
    {children}
  </div>
);
/** حالة القراءة: أول مرة خطوط رمادية، والغلط وياه زر */
export function Wait<T>({ q, rows = 6, children }: { q: Load<T>; rows?: number; children: (d: T) => ReactNode }) {
  if (q.d === null)
    return q.err ? (
      <Empty t={q.err}>
        <Btn onClick={q.again}>جرّب مرة ثانية</Btn>
      </Empty>
    ) : (
      <div className="bones" aria-busy="true" aria-label="يقرا">
        {Array.from({ length: rows }, (_, i) => (
          <i key={i} />
        ))}
      </div>
    );
  return (
    <>
      {q.err ? (
        <p className="bar bad" role="alert">
          {q.err}
          <button type="button" onClick={q.again}>
            جرّب
          </button>
        </p>
      ) : null}
      {children(q.d)}
    </>
  );
}
export function Pager({ n, at, size, set }: { n: number; at: number; size: number; set: (p: number) => void }) {
  if (n <= size) return null;
  const last = Math.ceil(n / size) - 1;
  return (
    <nav className="pager" aria-label="الصفحات">
      <button type="button" className="ib prev" disabled={at === 0} aria-label="اللي قبلها" onClick={() => set(at - 1)}>
        <Icon n="next" />
      </button>
      <span>
        {fmt(at * size + 1)} إلى {fmt(Math.min(n, (at + 1) * size))} من {fmt(n)}
      </span>
      <button type="button" className="ib" disabled={at >= last} aria-label="اللي بعدها" onClick={() => set(at + 1)}>
        <Icon n="next" />
      </button>
    </nav>
  );
}
export function Toast() {
  const { toast } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!toast || !d) return;
    /* ينفتح من جديد حتى يطلع فوگ أي ورقة مفتوحة */
    if (d.matches(':popover-open')) d.hidePopover();
    d.showPopover();
    const t = setTimeout(() => d.matches(':popover-open') && d.hidePopover(), toast.undo || toast.bad ? 6500 : 2800);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <div className="toast" role={toast?.bad ? 'alert' : 'status'} popover="manual" ref={ref} data-bad={toast?.bad || undefined}>
      {toast ? <span>{toast.t}</span> : null}
      {toast?.undo ? (
        <button
          type="button"
          onClick={() => {
            toast.undo?.();
            hush();
            ref.current?.hidePopover();
          }}
        >
          رجّعه
        </button>
      ) : null}
    </div>
  );
}
export const Money = ({ v, small }: { v: number; small?: boolean }) => (
  <span className={small ? 'mon sm' : 'mon'}>
    {fmt(v)} <i>د.ع</i>
  </span>
);
/** ينسخ ويگول */
export async function copy(t: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(t);
  } catch {
    const a = document.createElement('textarea');
    a.value = t;
    document.body.append(a);
    a.select();
    document.execCommand('copy');
    a.remove();
  }
}
