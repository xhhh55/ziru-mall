'use client';
// الإطار: ما ينفتح شي قبل ما الخادم يگول منو هذا وشنو يخصه
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { fmt } from '@/lib/base';
import { can, enter, leave, start, useApp, type Me, type Perm } from '~/lib/app';
import { watch } from '@/lib/oops';
import { Mark, Word } from '@/ui/Logo';
import { Asker, Btn, Empty, Sheet, Toast } from './kit';
import { Icon, type IconName } from './Icon';
import { Must, Step } from './Guard';
import { Claim, Login } from './Login';

export interface Page {
  h: string;
  t: string;
  i: IconName;
  /** الصلاحية. owner = صاحب السوق بس */
  p?: Perm | 'owner';
  n?: (m: Me) => number | undefined;
  bad?: boolean;
}
/** ينتظر جواب، أو انقبل وينتظر الفلوس */
const RETS = (m: Me): number => (m.n.rets ?? 0) + (m.n.back ?? 0);
const BOSS: [string, Page[]][] = [
  ['', [{ h: '/', t: 'اليوم', i: 'home' }]],
  [
    'الشغل',
    [
      { h: '/orders/', t: 'الطلبات', i: 'cart', p: 'orders', n: (m) => m.n.new },
      { h: '/quotes/', t: 'التسعيرات', i: 'calc', p: 'orders', n: (m) => m.n.quotes },
      { h: '/delivery/', t: 'التوصيل', i: 'truck', p: 'orders', n: (m) => m.n.wait },
      { h: '/returns/', t: 'المرتجعات', i: 'rot', p: 'orders', n: RETS },
      { h: '/support/', t: 'الدعم', i: 'chat', p: 'support', n: (m) => m.n.tickets },
      { h: '/people/', t: 'الزبائن', i: 'me', p: 'orders' },
      { h: '/reviews/', t: 'التقييمات', i: 'star', p: 'support' },
    ],
  ],
  [
    'البضاعة',
    [
      { h: '/shops/', t: 'المحلات', i: 'store', p: 'catalog', n: (m) => m.n.joins },
      { h: '/products/', t: 'المنتجات', i: 'tag', p: 'catalog' },
      { h: '/money/', t: 'حسابات المحلات', i: 'cash', p: 'owner' },
      { h: '/coupons/', t: 'الكوبونات', i: 'cut', p: 'owner' },
    ],
  ],
  [
    'الموقع',
    [
      { h: '/ads/', t: 'الإعلانات', i: 'play', p: 'site' },
      { h: '/site/', t: 'الواجهة والتواصل', i: 'wall', p: 'site' },
      { h: '/pics/', t: 'صور الموقع', i: 'img', p: 'site' },
      { h: '/news/', t: 'إشعار للزبائن', i: 'send', p: 'owner' },
    ],
  ],
  [
    'الإدارة',
    [
      { h: '/reports/', t: 'التقارير', i: 'chart', p: 'reports' },
      { h: '/team/', t: 'الفريق والسواق', i: 'team', p: 'owner' },
      { h: '/rules/', t: 'الشروط والنصوص', i: 'law', p: 'owner' },
      { h: '/log/', t: 'السجل', i: 'log', p: 'owner' },
      { h: '/watch/', t: 'المراقبة', i: 'eye', p: 'owner', n: (m) => m.n.sick },
    ],
  ],
];
const SHOP: [string, Page[]][] = [
  ['', [{ h: '/', t: 'اليوم', i: 'home' }]],
  [
    'محلي',
    [
      { h: '/orders/', t: 'الطلبات', i: 'cart', n: (m) => m.n.new },
      { h: '/quotes/', t: 'التسعيرات', i: 'calc', n: (m) => m.n.quotes },
      { h: '/products/', t: 'المنتجات', i: 'tag' },
      { h: '/returns/', t: 'المرتجعات', i: 'rot', n: RETS },
      { h: '/money/', t: 'حسابي ويا المول', i: 'cash' },
      { h: '/coupons/', t: 'الكوبونات', i: 'cut' },
      { h: '/shop/', t: 'معلومات المحل', i: 'store' },
      { h: '/reviews/', t: 'التقييمات', i: 'star' },
      { h: '/reports/', t: 'التقارير', i: 'chart' },
      { h: '/support/', t: 'راسل الإدارة', i: 'chat', n: (m) => m.n.tickets },
    ],
  ],
];
const RIDE: [string, Page[]][] = [
  [
    '',
    [
      { h: '/', t: 'التوصيلات', i: 'truck', n: (m) => m.n.todo },
      { h: '/cash/', t: 'العهدة', i: 'cash' },
    ],
  ],
];
const MINE: Page[] = [
  { h: '/notes/', t: 'الإشعارات', i: 'bell' },
  { h: '/me/', t: 'حسابي', i: 'edit' },
];
export function nav(m: Me): [string, Page[]][] {
  const l = m.role === 'vendor' ? SHOP : m.role === 'driver' ? RIDE : BOSS;
  return l.map(([t, p]): [string, Page[]] => [t, p.filter((x) => !x.p || (x.p === 'owner' ? m.role === 'owner' : can(m, x.p)))]).filter(([, p]) => p.length);
}
const ROLE: Record<Me['role'], string> = { owner: 'صاحب السوق', staff: 'الفريق', vendor: 'محل', driver: 'سائق' };

function Item({ p, me, path, shut }: { p: Page; me: Me; path: string; shut?: () => void }) {
  const n = p.n?.(me);
  return (
    <Link href={p.h} aria-current={path === p.h ? 'page' : undefined} onClick={shut}>
      <Icon n={p.i} />
      <span>{p.t}</span>
      {n ? <b aria-label={`${fmt(n)} ينتظر`}>{fmt(n)}</b> : null}
    </Link>
  );
}
function Side({ me, path, unread, shut }: { me: Me; path: string; unread: number; shut?: () => void }) {
  return (
    <>
      <nav aria-label="صفحات اللوحة">
        {nav(me).map(([t, l]) => (
          <div key={t}>
            {t ? <h2>{t}</h2> : null}
            {l.map((p) => (
              <Item key={p.h} p={p} me={me} path={path} shut={shut} />
            ))}
          </div>
        ))}
        <div>
          <h2>{me.name || ROLE[me.role]}</h2>
          {MINE.map((p) => (
            <Item key={p.h} p={p.h === '/notes/' ? { ...p, n: () => unread } : p} me={me} path={path} shut={shut} />
          ))}
        </div>
      </nav>
    </>
  );
}
/** صفحة تنفتح من داخل صفحة: نفس صلاحيتها، ونفس مكانها بالقائمة */
const UNDER: Record<string, string> = { '/import/': '/products/' };
function Frame({ me, children }: { me: Me; children: ReactNode }) {
  const here = usePathname();
  const path = UNDER[here] ?? here;
  const { notes } = useApp();
  const [all, setAll] = useState(false);
  const unread = notes.filter((n) => !n.read).length;
  const pages = nav(me).flatMap(([, l]) => l);
  const ok = pages.concat(MINE).some((p) => p.h === path);
  const dock = pages.slice(0, 4);
  useEffect(() => {
    /* العدد يطلع على أيقونة اللوحة بالموبايل */
    const n = (me.n.new ?? me.n.todo ?? 0) + (me.n.tickets ?? 0);
    void (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => undefined);
  }, [me]);
  useEffect(() => {
    /* القائمة أطول من الشاشة: الصفحة المفتوحة تنشاف بيها */
    document.querySelector('.frame>.side a[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, [path]);
  return (
    <div className="frame">
      <a className="skip" href="#main">
        للمحتوى
      </a>
      <aside className="side">
        <Link href="/" className="brand" aria-label="لوحة ZIRU MALL">
          <Mark />
          <span>
            <Word />
            <small>{me.shop?.name ?? 'لوحة التحكم'}</small>
          </span>
        </Link>
        <Side me={me} path={path} unread={unread} />
      </aside>
      <main id="main">
        {ok ? (
          children
        ) : (
          <Empty t="هاي الصفحة مو ضمن صلاحيتك">
            <Link className="btn" href="/">
              ارجع لليوم
            </Link>
          </Empty>
        )}
      </main>
      <nav className="dock" aria-label="تنقل سريع">
        {dock.map((p) => (
          <Item key={p.h} p={p} me={me} path={path} />
        ))}
        <button type="button" aria-expanded={all} onClick={() => setAll(true)}>
          <Icon n="menu" />
          <span>الكل</span>
          {unread ? <b aria-label={`${fmt(unread)} إشعار`}>{fmt(unread)}</b> : null}
        </button>
      </nav>
      {all ? (
        <Sheet title="اللوحة" say={me.shop?.name ?? me.email} onClose={() => setAll(false)}>
          <div className="side in">
            <Side me={me} path={path} unread={unread} shut={() => setAll(false)} />
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  const { st, me } = useApp();
  const [claim, setClaim] = useState<string | null>(null);
  useEffect(() => {
    /* اللوحة ما تنعرض داخل موقع ثاني */
    if (top !== self) {
      document.body.textContent = 'افتح اللوحة من عنوانها.';
      return;
    }
    const m = /^#(?:setup-([\w-]{8,80})|(reset-[\w-]{8,80}))$/.exec(location.hash);
    if (m) setClaim((m[1] ?? m[2])!);
    watch();
    start();
  }, []);
  let v: ReactNode;
  if (claim !== null)
    v = (
      <Claim
        code={claim}
        done={() => {
          history.replaceState(null, '', location.pathname);
          setClaim(null);
        }}
      />
    );
  else if (st === 'in' && me) v = <Frame me={me}>{children}</Frame>;
  else if (st === 'out') v = <Login />;
  else if (st === 'step') v = <Step />;
  else if (st === 'enroll') v = <Must />;
  else if (st === 'none')
    v = (
      <Gate>
        <Empty t="حسابك ما مربوط باللوحة" say="إذا المفروض عندك صلاحية، خابر صاحب السوق يرجعها.">
          <Btn onClick={() => void leave()}>اطلع من الحساب</Btn>
        </Empty>
      </Gate>
    );
  else if (st === 'off')
    v = (
      <Gate>
        <Empty t="ما وصلنا للخادم" say="النت مقطوع أو ضعيف. اللوحة تحتاج نت.">
          <Btn onClick={() => void enter()}>جرّب مرة ثانية</Btn>
        </Empty>
      </Gate>
    );
  else v = <Gate load />;
  return (
    <>
      {v}
      <Asker />
      <Toast />
    </>
  );
}
export const Gate = ({ children, load }: { children?: ReactNode; load?: boolean }) => (
  <main className="gate" id="main" aria-busy={load || undefined}>
    <div className="plate">
      <Mark />
      <Word />
      <p>لوحة التحكم</p>
    </div>
    <div className="in">{load ? <p className="vh">يفتح</p> : children}</div>
  </main>
);
