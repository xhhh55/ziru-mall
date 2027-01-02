// الموقع يفتح من ذاكرة الجهاز حتى لو النت ضعيف أو مقطوع.
// الصفحات من النت أول (والمحفوظ إذا تأخر)، ملفات البناء من الذاكرة لأن أسماءها تتغير ويا كل نسخة، والصور تنعرض فوراً وتتجدد بهدوء.
// أسعار السوق والطلبات تجي من القاعدة، وهذا الملف ما يمسّها أبداً.
/** يزيد رقم إذا تبدلت صور بنفس أساميها، حتى الذاكرة القديمة تنشال مرة وحدة */
const V='zm10';
const PAGES = `${V}-p`;
const FILES = `${V}-f`;
const PICS = `${V}-i`;
const MAX = { [PAGES]: 60, [FILES]: 140, [PICS]: 420 };
const WAIT = 3500;
const DAY = 864e5;
const root = new URL('./', self.location.href).pathname;

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll([`${root}home/`, `${root}cart/`]).catch(() => {})));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((l) => Promise.all(l.filter((k) => /^zm\d+-/.test(k) && !k.startsWith(`${V}-`)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** الأقدم ينشال أول، حتى الذاكرة ما تكبر على تلفون الزبون */
async function trim(name) {
  const c = await caches.open(name);
  const l = await c.keys();
  for (const k of l.slice(0, Math.max(0, l.length - MAX[name]))) await c.delete(k);
}
async function put(name, req, res) {
  if (!res.ok || res.status !== 200 || res.type !== 'basic') return;
  const c = await caches.open(name);
  /* كل المنتجات صفحة وحدة والرابط يفرق، فتنحفظ مرة وحدة */
  await c.put(name === PAGES ? new URL(req.url).pathname : req, res);
  if (Math.random() < 0.1) await trim(name);
}
const fresh = async (name, req, e) => {
  const res = await fetch(req);
  e.waitUntil(put(name, req, res.clone()).catch(() => {}));
  return res;
};

/** الصفحة: النت أول. إذا تأخر أو انقطع، آخر نسخة محفوظة */
async function page(e) {
  /* القسم والمنتج بنفس الصفحة والرابط يفرق، فالمحفوظ ينلكه بلا الاستعلام */
  const old = () => caches.open(PAGES).then((c) => c.match(e.request, { ignoreSearch: true }));
  const net = fresh(PAGES, e.request, e);
  const slow = new Promise((ok) => setTimeout(ok, WAIT)).then(old).then((r) => r ?? net);
  try {
    return await Promise.race([net, slow]);
  } catch {
    return (await old()) ?? (await caches.match(`${root}home/`)) ?? Response.error();
  }
}
async function file(e) {
  return (await caches.match(e.request)) ?? fresh(FILES, e.request, e);
}
async function pic(e) {
  const old = await caches.match(e.request);
  if (!old) return fresh(PICS, e.request, e);
  const at = Date.parse(old.headers.get('date') ?? '') || 0;
  if (Date.now() - at > DAY) e.waitUntil(fresh(PICS, e.request, e).catch(() => {}));
  return old;
}

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(root) || e.request.headers.has('range')) return;
  const p = u.pathname.slice(root.length);
  if (p.startsWith('_next/static/')) e.respondWith(file(e));
  else if (/^(img|font)\/.+\.(webp|png|jpg|svg|woff2)$/.test(p)) e.respondWith(pic(e));
  else if (e.request.mode === 'navigate' ? !p.includes('.') : p.endsWith('.txt')) e.respondWith(page(e));
});

/* إشعار الزبون: وصل عرض، تغير طلب، أو رد عليه الدعم */
/* إشعار العروض يفتح صفحة من الموقع بس، نفس قائمة hrefOf */
const NEWS = { studio: 'studio.html', stores: 'stores/', market: 'market/', deals: 'market/?off=1', atelier: 'atelier/', calculator: 'calculator/', support: 'support/', quote: 'quote/?new=1' };
const AT = { item: 'product/?id=', shop: 'store/?id=', dept: 'market/?d=', space: 'market/?s=', sector: 'sector/?k=' };
const news = (r) => {
  const [, t, id] = /^(item|shop|dept|space|sector)-([\w-]{1,40})$/.exec(r || '') ?? [];
  return t ? AT[t] + id : Object.hasOwn(NEWS, r) ? NEWS[r] : 'home/';
};
const go = (d) => (d.kind === 'news' ? news(d.ref) : d.kind === 'quote' ? `quote/?id=${encodeURIComponent(d.ref || '')}` : d.kind === 'ticket' ? 'support/' : d.kind === 'status' || d.kind === 'cancel' || d.kind === 'return' ? 'orders/' : 'account/');
self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data.json();
  } catch {
    /* إشعار بلا بيانات */
  }
  e.waitUntil(
    self.registration.showNotification(String(d.title || 'ZIRU MALL').slice(0, 120), {
      body: String(d.body || '').slice(0, 200),
      icon: 'icon.png',
      badge: 'icon.png',
      lang: 'ar',
      dir: 'rtl',
      tag: `${d.kind || 'x'}-${d.ref || ''}`,
      data: go(d),
    }),
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const to = new URL(e.notification.data || 'home/', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (l) => {
      const w = l.find((c) => c.url.startsWith(self.registration.scope) && !c.url.includes('/panel/'));
      if (!w) return self.clients.openWindow(to);
      await w.focus();
      return w.navigate(to).catch(() => self.clients.openWindow(to));
    }),
  );
});
