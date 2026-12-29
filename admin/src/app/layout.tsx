import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Suspense, type ReactNode } from 'react';
import { Shell } from '~/ui/Shell';
import './globals.css';

const ar = localFont({ src: './fonts/fus-ar.woff2', weight: '200 800', display: 'swap', variable: '--ar', adjustFontFallback: false });
const la = localFont({ src: './fonts/fus-la.woff2', weight: '200 800', display: 'swap', variable: '--la', adjustFontFallback: 'Arial' });
const base = process.env.NEXT_PUBLIC_PANEL;

export const metadata: Metadata = {
  title: { default: 'لوحة ZIRU MALL', template: '%s، لوحة ZIRU MALL' },
  description: 'لوحة الإدارة والمحلات والسواق.',
  robots: { index: false, follow: false, noarchive: true },
  manifest: `${base}/manifest.webmanifest`,
  icons: { icon: `${base}/icon.svg`, apple: `${base}/icon.png` },
  appleWebApp: { capable: true, title: 'لوحة زيرو', statusBarStyle: 'default' },
  referrer: 'no-referrer',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#ffffff' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${ar.variable} ${la.variable}`}>
      <body>
        <Suspense>
          <Shell>{children}</Shell>
        </Suspense>
      </body>
    </html>
  );
}
