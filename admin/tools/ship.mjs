// ينشر اللوحة بمستودع souq-tashteeb: الملفات المبنية بمجلد panel، والعنوان القديم panel.html يتحول لها
// node tools/ship.mjs <مجلد المستودع>
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = resolve(new URL('../out', import.meta.url).pathname);
const repo = resolve(process.argv[2] ?? '');
if (!process.argv[2] || !existsSync(join(repo, '.git')) || !existsSync(join(repo, 'studio.html'))) throw new Error(`مو مستودع السوق: ${repo}`);
const first = readFileSync(join(out, 'index.html'), 'utf8');
if (!first.includes('Content-Security-Policy')) throw new Error('شغّل npm run build أول');
if (!first.includes('noindex')) throw new Error('اللوحة لازم ما تنرفع لمحركات البحث');

const dir = join(repo, 'panel');
rmSync(dir, { recursive: true, force: true });
cpSync(out, dir, { recursive: true });
writeFileSync(join(repo, '.nojekyll'), '');

/* رابط فتح حساب صاحب السوق بيه رمز بعد #، فينتقل ويا التحويل */
const csp = "default-src 'none'; script-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
writeFileSync(join(repo, 'js', 'to-panel.js'), "location.replace('panel/' + location.search + location.hash);\n");
writeFileSync(
  join(repo, 'panel.html'),
  `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="viewport" content="width=device-width,initial-scale=1"><title>لوحة ZIRU MALL</title><script src="js/to-panel.js"></script></head>
<body><p><a href="panel/">اللوحة انتقلت، افتحها من هنا</a></p></body></html>
`,
);
console.log(`جاهز: ${dir}`);
