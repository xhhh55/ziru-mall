// يجهّز المستودع للنشر: الصفحات المبنية بالجذر، والمصدر بمجلد web، والروابط القديمة تتحول لمكانها الجديد
// node tools/ship.mjs <مجلد المستودع>
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { headers } from './headers.mjs';

const web = resolve(new URL('..', import.meta.url).pathname);
const repo = resolve(process.argv[2] ?? join(web, '..'));
if (!existsSync(join(repo, '.git')) || !existsSync(join(repo, 'studio.html'))) throw new Error(`مو مستودع الموقع: ${repo}`);
const out = join(web, 'out');
if (!readFileSync(join(out, 'index.html'), 'utf8').includes('Content-Security-Policy')) throw new Error('شغّل npm run build أول');

/* ملفات البناء السابق أسماؤها تتغير كل مرة، فتنشال قبل النسخ */
rmSync(join(repo, '_next'), { recursive: true, force: true });
cpSync(out, repo, { recursive: true });
writeFileSync(join(repo, '.nojekyll'), '');

const src = join(repo, 'web');
if (src !== web) {
  mkdirSync(src, { recursive: true });
  /* ملف انحذف من المصدر ما يبقى بالمستودع */
  for (const f of ['src', 'tools', 'public']) rmSync(join(src, f), { recursive: true, force: true });
  for (const f of ['src', 'tools', 'public', 'package.json', 'package-lock.json', 'tsconfig.json', 'next.config.ts', 'next-env.d.ts'])
    if (existsSync(join(web, f))) cpSync(join(web, f), join(src, f), { recursive: true });
}

/* الصفحات القديمة: روابطها تبقى تشتغل */
const old = {
  'store.html': 'home/',
  'departments.html': 'market/',
  'shops.html': 'stores/',
  'product.html': 'market/',
  'cart.html': 'cart/',
  'orders.html': 'orders/',
  'login.html': 'account/',
  'walk/index.html': 'stores/',
  'business/index.html': 'home/',
};
const csp = "default-src 'none'; script-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
for (const [f, to] of Object.entries(old)) {
  const up = f.includes('/') ? '../' : '';
  mkdirSync(join(repo, f, '..'), { recursive: true });
  writeFileSync(
    join(repo, f),
    `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ZIRU MALL</title><link rel="canonical" href="https://xhhh55.github.io/souq-hosh/${to}"><script type="module" src="${up}js/old.js"></script></head>
<body><p><a href="${up}${to}">الصفحة انتقلت، كمّل من هنا</a></p></body></html>
`,
  );
}
headers(repo);
console.log(`جاهز: ${repo}`);
