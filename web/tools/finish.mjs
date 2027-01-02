// بعد البناء: يقفل كل صفحة بسياسة أمان صارمة. السكربتات المسموحة هي ملفاتنا، وبصمة كل سكربت داخل الصفحة
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = new URL(process.argv[2] === 'admin' ? '../../admin/out/' : '../out/', import.meta.url).pathname;
const API = 'svjczslsjgokhawqkjhj.supabase.co';
const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : [join(d, e.name)]));

let n = 0;
for (const f of files(OUT).filter((x) => x.endsWith('.html'))) {
  let h = readFileSync(f, 'utf8');
  if (h.includes('http-equiv="Content-Security-Policy"')) continue;
  const inline = [...h.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter(Boolean);
  const hash = [...new Set(inline.map((s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`))];
  if (/\son\w+="/.test(h.replace(/<script[\s\S]*?<\/script>/g, ''))) throw new Error(`مستمع داخل الصفحة: ${f}`);
  const csp = [
    "default-src 'none'",
    `script-src 'self' ${hash.join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    /* مربعات الخريطة بصفحة إتمام الطلب */
    `img-src 'self' data: blob: https://${API}${process.argv[2] === 'admin' ? '' : ' https://tile.openstreetmap.org'}`,
    `media-src 'self' https://${API}${process.argv[2] === 'admin' ? ' blob:' : ''}`,
    "font-src 'self'",
    `connect-src 'self' blob: https://${API} wss://${API}`,
    "manifest-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'self'",
  ].join('; ');
  /* الوسم يجي قبل أي سكربت أو ملف بالصفحة */
  h = h.replace(/<head>/, `<head><meta http-equiv="Content-Security-Policy" content="${csp}"/>`);
  writeFileSync(f, h);
  n++;
}
console.log(`CSP: ${n} صفحة`);
