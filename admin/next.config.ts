import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { NextConfig } from 'next';

// اللوحة تطبيق منفصل عن الموقع، وتستعمل منه الأقسام والصور والأيقونات بس (@/ = ../web/src)
/* رقم النسخة ينكتب ويا كل خطأ، حتى نعرف من يا رفعة */
const V = /const V ?= ?'(\w+)'/.exec(readFileSync(join(import.meta.dirname, '../web/public/sw.js'), 'utf8'))?.[1] ?? '';

const config: NextConfig = {
  output: 'export',
  basePath: process.env.PANEL_BASE ?? '/souq-tashteeb/panel',
  trailingSlash: true,
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  turbopack: { root: join(import.meta.dirname, '..') },
  env: { NEXT_PUBLIC_V: V, NEXT_PUBLIC_BASE: process.env.SITE_BASE ?? '/souq-hosh', NEXT_PUBLIC_PANEL: process.env.PANEL_BASE ?? '/souq-tashteeb/panel' },
};

export default config;
