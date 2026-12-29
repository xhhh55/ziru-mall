// محلات العرض: نفس بضاعة الموقع النموذجية، تنكتب بالقاعدة حتى اللوحة تتحكم بيها. تنشال كلها بزر من صفحة المحلات
// node db/seed/demo.mjs demo.sql
import { readFileSync, writeFileSync } from 'node:fs';

const c = JSON.parse(readFileSync(new URL('../../web/src/data/catalog.json', import.meta.url), 'utf8'));
const ETA = [2, 1, 1, 3, 1, 7, 7, 5, 2, 3, 1, 4, 7, 2, 5, 1, 5, 1, 3, 2];
const WAS = { s9p66: 1.18, s1p9: 1.15, s3p24: 1.25, s6p0: 1.12, s18p0: 1.1, s10p1: 1.15, s9p92: 1.2, s5p8: 1.12, s2p7: 1.1, s9p74: 1.15, s14p0: 1.12, s3p20: 1.2 };
const q = (v) => `'${String(v).replaceAll("'", "''")}'`;
const shops = [];
const items = [];
c.shops.forEach((s, i) => {
  shops.push(`(${q(s.id)},${q(s.name)},${q(s.area)},${q(s.phone)},${q(s.hours)},${s.fee},${s.min},${ETA[i] ?? 3},true,${i + 1},'2026-01-01')`);
  s.items.forEach(([n, d, p, u, im], k) => {
    const id = `${s.id}p${k}`;
    const was = WAS[id] ? Math.round((p * WAS[id]) / 1000) * 1000 : 0;
    items.push(`(${q(id)},${q(s.id)},${k + 1},${q(n)},${q(d)},${p},${q(u)},${q(im)},${was || 'null'},${was ? 'now()' : 'null'},'2026-01-01')`);
  });
});
writeFileSync(
  process.argv[2],
  `insert into public.shops(id,name,area,phone,hours,fee,min,eta,demo,pos,created_at) values
${shops.join(',\n')};
insert into public.products(id,shop_id,pos,name,dept,price,unit,img,was,was_at,created_at) values
${items.join(',\n')};
insert into public.site(key,val) values('settings','{"hide":true}') on conflict(key) do update set val=public.site.val||excluded.val;
`,
);
console.log(shops.length, items.length);
