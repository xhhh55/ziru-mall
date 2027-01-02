'use client';
// إطار الموقع: الشريط، القائمة، التذييل، وتبويبات الموبايل
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { asset, showPhone } from '@/lib/base';
import { DEPTS } from '@/lib/catalog';
import { hrefOf, SECTORS } from '@/lib/config';
import { lines, start, useMall, useToast } from '@/lib/engine';
import { LAWS } from '@/lib/legal';
import { watch } from '@/lib/oops';
import { watchInstall } from '@/lib/push';
import { visit } from '@/lib/visit';
import { DeptShot } from './bits';
import { Icon, type IconName } from './Icon';
import { Mark, Word } from './Logo';
import { Picker } from './Opts';
import { Install } from './Ping';
import { Finder, Seek } from './Search';

const NAV: [string, string][] = [
  ['/market/', 'السوق'],
  ['/sector/', 'جهّز مشروعك'],
  ['/quote/', 'اطلب تسعيرة'],
  ['/stores/', 'المحلات'],
  ['/market/?off=1', 'العروض'],
  ['/atelier/', 'الأتيليه'],
  ['/calculator/', 'الحاسبة'],
];

/** العروض تبين من يصير أكو سعر نازل */
const navOf = (off: boolean): [string, string][] => (off ? NAV : NAV.filter(([h]) => !h.includes('off=')));

function ToastBar() {
  const t = useToast();
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!t) return;
    setOn(true);
    const h = setTimeout(() => setOn(false), t.act ? 5000 : 2600);
    return () => clearTimeout(h);
  }, [t]);
  return (
    <div className="toast" role="status" data-on={on || undefined}>
      {t ? <span>{t.text}</span> : null}
      {t?.act ? (
        <button
          type="button"
          onClick={() => {
            setOn(false);
            t.act?.run();
          }}
        >
          {t.act.label}
        </button>
      ) : null}
    </div>
  );
}

/** الأقسام كلها بفروعها: لوحة تحت الشريط بالحاسبة، وصفحة كاملة بالموبايل */
function Menu({ path, shut }: { path: string; shut: () => void }) {
  const { cat, cfg } = useMall();
  return (
    <div id="menu" className="menu">
      <nav aria-label="القائمة">
        <div className="names">
          {navOf(cat.off).map(([h, t]) => (
            <Link key={h} href={h} aria-current={path === h ? 'page' : undefined} onClick={shut}>
              {t}
            </Link>
          ))}
          <a href={asset('studio.html')}>صوّر غرفتك</a>
          <Link href="/orders/" aria-current={path === '/orders/' ? 'page' : undefined} onClick={shut}>
            طلباتي
          </Link>
          <Link href="/support/" aria-current={path === '/support/' ? 'page' : undefined} onClick={shut}>
            الدعم
          </Link>
        </div>
        <div className="mtop">
          {SECTORS.map((s) => (
            <Link key={s.k} href={`/sector/?k=${s.k}`} onClick={shut}>
              <b>{cfg.sectors[s.k].n}</b>
              <small>{cfg.sectors[s.k].t}</small>
            </Link>
          ))}
        </div>
        <ul className="tree">
          {cat.groups.map((g) => (
            <li key={g.k}>
              <Link href={`/market/?g=${g.k}`} onClick={shut}>
                <DeptShot k={g.k} />
                <b>{g.n}</b>
              </Link>
              <div>
                {g.l.map((d) => (
                  <Link key={d} href={`/market/?d=${d}`} onClick={shut}>
                    {DEPTS[d]}
                  </Link>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function Header({ path }: { path: string }) {
  const { acct, cat, notes, home, fav } = useMall();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    document.documentElement.toggleAttribute('data-menu', menu);
    if (!menu) return;
    const esc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setMenu(false);
    };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [menu]);
  const n = lines(home).length;
  return (
    <>
      <header className="top">
        <Link className="brand" href="/home/" aria-label="ZIRU MALL، الرئيسية">
          <Mark />
          <Word />
        </Link>
        <button type="button" className="burger" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>
          <Icon n={menu ? 'x' : 'menu'} />
          <span>الأقسام</span>
        </button>
        <Seek />
        <div className="acts">
          <Link className="ico me" href="/account/" aria-label={acct ? 'حسابي' : 'دخول'} data-dot={notes.some((x) => !x.read) || undefined}>
            <Icon n="me" />
            <span>{acct?.name ? acct.name.split(' ')[0] : 'دخول'}</span>
          </Link>
          <Link className="ico hrt" href="/account/?t=saved" aria-label={fav.size ? `المفضلة، ${fav.size}` : 'المفضلة'}>
            <Icon n={fav.size ? 'heart' : 'heart0'} />
            <span>المفضلة</span>
          </Link>
          <Link className="ico bag" href="/cart/" aria-label={n ? `السلة، ${n}` : 'السلة'}>
            <Icon n="cart" />
            {n ? <b key={n}>{n}</b> : null}
            <span>السلة</span>
          </Link>
        </div>
      </header>
      <nav className="nav" aria-label="أقسام المول">
        {navOf(cat.off).map(([h, t]) => (
          <Link key={h} href={h} aria-current={path === h ? 'page' : undefined}>
            {t}
          </Link>
        ))}
        <a href={asset('studio.html')}>صوّر غرفتك</a>
        <Link href="/support/">الدعم</Link>
        <Link href="/orders/">تابع طلبك</Link>
      </nav>
      {menu ? (
        <>
          <div className="veil" onClick={() => setMenu(false)} />
          <Menu path={path} shut={() => setMenu(false)} />
        </>
      ) : null}
    </>
  );
}

const DOCK: [string, string, IconName][] = [
  ['/home/', 'الرئيسية', 'home'],
  ['/market/', 'الأقسام', 'grid'],
  ['/stores/', 'المحلات', 'store'],
  ['/cart/', 'السلة', 'cart'],
  ['/account/', 'حسابي', 'me'],
];
/** شريط الموبايل: كل شي يم الإبهام، وكل زر مكتوب اسمه */
function Dock({ path }: { path: string }) {
  const { home } = useMall();
  const n = lines(home).length;
  return (
    <nav className="dock" aria-label="تنقل سريع">
      {DOCK.map(([h, t, i]) => (
        <Link key={h} href={h} aria-label={i === 'cart' && n ? `${t}، ${n}` : t} aria-current={path === h ? 'page' : undefined}>
          <i>
            <Icon n={i} />
            {i === 'cart' && n ? <b key={n}>{n}</b> : null}
          </i>
          <span>{t}</span>
        </Link>
      ))}
    </nav>
  );
}

/** شريط خبر فوگ الموقع، ينكتب من اللوحة. وإذا المول وقّف الطلبات فهذا أهم */
function Strip() {
  const { cat, cfg, mode } = useMall();
  if (cfg.stop.on)
    return (
      <p className="strip" data-stop="" role="status">
        ما نستلم طلبات هسه{cfg.stop.t ? `: ${cfg.stop.t}` : '، سلتك تبقى محفوظة'}
      </p>
    );
  /* القاعدة ما ردت وماكو نسخة محفوظة */
  if (mode === 'off' && cat.shops[0]?.local) return <p className="strip">ما وصلنا للمحلات. هاي بضاعة نموذج، ونحاول من جديد.</p>;
  if (!cfg.strip.on) return null;
  const to = hrefOf(cfg.strip.go);
  return <p className="strip">{!to ? cfg.strip.t : to.endsWith('.html') ? <a href={asset(to)}>{cfg.strip.t}</a> : <Link href={to}>{cfg.strip.t}</Link>}</p>;
}

function Footer() {
  const { cat, cfg } = useMall();
  const c = cfg.contact;
  const links: [string, string][] = [];
  if (c.phone) links.push([`tel:${c.phone}`, showPhone(c.phone)]);
  if (c.wa) links.push([`https://wa.me/964${c.wa.slice(1)}`, 'واتساب']);
  if (c.mail) links.push([`mailto:${c.mail}`, c.mail]);
  if (c.insta) links.push([`https://instagram.com/${c.insta}`, 'انستغرام']);
  if (c.fb) links.push([`https://facebook.com/${c.fb}`, 'فيسبوك']);
  if (c.tiktok) links.push([`https://tiktok.com/@${c.tiktok}`, 'تيك توك']);
  return (
    <footer className="foot">
      <nav aria-label="تسوّق">
        <h2>تسوّق</h2>
        <Link href="/market/">السوق</Link>
        <Link href="/stores/">المحلات</Link>
        {cat.off ? <Link href="/market/?off=1">العروض</Link> : null}
      </nav>
      <nav aria-label="جهّز مشروعك">
        <h2>جهّز مشروعك</h2>
        {SECTORS.map((s) => (
          <Link key={s.k} href={`/sector/?k=${s.k}`}>
            {cfg.sectors[s.k].n}
          </Link>
        ))}
        <Link href="/quote/">اطلب تسعيرة</Link>
      </nav>
      <nav aria-label="أدوات">
        <h2>أدوات</h2>
        <Link href="/atelier/">غرف جاهزة</Link>
        <Link href="/calculator/">الحاسبة</Link>
        <a href={asset('studio.html')}>صوّر غرفتك</a>
      </nav>
      <nav aria-label="حسابك">
        <h2>حسابك</h2>
        <Link href="/orders/">طلباتي</Link>
        <Link href="/account/?t=saved">المفضلة</Link>
        <Link href="/support/">الدعم</Link>
        <Install className="flk" />
      </nav>
      <div className="say4">
        <p>{cfg.contact.addr || 'بغداد، العراق'}. كل الأسعار بالدينار العراقي.</p>
        {cfg.contact.hours ? <p>الدوام: {cfg.contact.hours}</p> : null}
        {links.length ? (
          <p className="soc">
            {links.map(([h, n]) => (
              <a key={h} href={h} {...(h.startsWith('https') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                {n}
              </a>
            ))}
          </p>
        ) : null}
      </div>
      <nav className="laws" aria-label="الشروط والسياسات">
        {LAWS.map(([k, t]) => (
          <Link key={k} href={`/legal/${k}/`}>
            {t}
          </Link>
        ))}
      </nav>
      <Word />
    </footer>
  );
}

/** صفحات بيها شريط شراء خاص، فالتبويبات تنزل عنها */
const BUY = ['/product/', '/checkout/'];

/** ذاكرة الموقع: تتسجل بعد ما تخلص الصفحة، حتى ما تزاحم أول تحميل */
function keep(): void {
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
  const go = (): void => void navigator.serviceWorker.register(asset('sw.js'), { scope: asset('') }).catch((e: unknown) => console.warn(e));
  if (document.readyState === 'complete') go();
  else addEventListener('load', go, { once: true });
}

function Seen() {
  const path = usePathname();
  const id = useSearchParams().get('id') ?? '';
  useEffect(() => visit(path, id), [path, id]);
  return null;
}
const seen = (
  <Suspense>
    <Seen />
  </Suspense>
);

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  useEffect(start, []);
  useEffect(keep, []);
  useEffect(watchInstall, []);
  useEffect(watch, []);
  const { home } = useMall();
  const buy = BUY.includes(path) || (path === '/cart/' && lines(home).length > 0);
  if (path === '/')
    return (
      <>
        {children}
        {seen}
      </>
    );
  return (
    <>
      <a className="skip" href="#main">
        للمحتوى
      </a>
      <Strip />
      <Header path={path} />
      <main id="main">{children}</main>
      <Footer />
      {buy ? null : <Dock path={path} />}
      <Suspense>
        <Finder />
      </Suspense>
      {seen}
      <Picker />
      <ToastBar />
    </>
  );
}
