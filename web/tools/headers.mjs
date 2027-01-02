// رؤوس الحماية للاستضافة الحقيقية: _headers لـCloudflare وNetlify، وvercel.json لـVercel.
// GitHub Pages ما يقبل رؤوس، فسياسة المحتوى مكتوبة داخل كل صفحة، وهذي تزيد عليها اللي ما ينكتب بالصفحة
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const all = {
  'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'; upgrade-insecure-requests",
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(self), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};
const long = 'public, max-age=31536000, immutable';
const week = 'public, max-age=604800';

export function headers(repo) {
  writeFileSync(
    join(repo, '_headers'),
    `/*\n${Object.entries(all)
      .map(([k, v]) => `  ${k}: ${v}`)
      .join('\n')}\n/_next/static/*\n  Cache-Control: ${long}\n${['img', 'vid', 'lib', 'font'].map((d) => `/${d}/*\n  Cache-Control: ${week}\n`).join('')}`,
  );
  const list = (o) => Object.entries(o).map(([key, value]) => ({ key, value }));
  writeFileSync(
    join(repo, 'vercel.json'),
    `${JSON.stringify(
      {
        trailingSlash: true,
        headers: [
          { source: '/(.*)', headers: list(all) },
          { source: '/_next/static/(.*)', headers: list({ 'Cache-Control': long }) },
          { source: '/(img|vid|lib|font)/(.*)', headers: list({ 'Cache-Control': week }) },
        ],
      },
      null,
      1,
    )}\n`,
  );
}
