import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import { Shell } from '@/ui/Shell';
import './globals.css';

/* فسطاط: خط متغيّر هندسي حديث، برخصة مفتوحة. الحروف العربية بملف، واللاتينية والأرقام بملف */
const ar = localFont({ src: './fonts/fus-ar.woff2', weight: '200 800', display: 'swap', variable: '--ar', adjustFontFallback: false });
const la = localFont({ src: './fonts/fus-la.woff2', weight: '200 800', display: 'swap', variable: '--la', adjustFontFallback: 'Arial' });

const SITE = 'https://xhhh55.github.io/souq-hosh/';
const title = 'ZIRU MALL، مول تجهيز البيوت والمشاريع ببغداد';
const description = 'محلات بغداد للكاشي والأصباغ والأثاث والإنارة والصحيات بمكان واحد. قارن الأسعار، احسب كمياتك، وجرّب القطع بصورة غرفتك.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: title, template: '%s، ZIRU MALL' },
  description,
  manifest: `${process.env.NEXT_PUBLIC_BASE}/manifest.webmanifest`,
  icons: { icon: `${process.env.NEXT_PUBLIC_BASE}/icon.svg`, apple: `${process.env.NEXT_PUBLIC_BASE}/icon.png` },
  openGraph: { type: 'website', title, description, url: SITE, locale: 'ar_IQ', siteName: 'ZIRU MALL', images: [{ url: `${SITE}thumb.jpg`, width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image', images: [`${SITE}thumb.jpg`] },
  referrer: 'strict-origin-when-cross-origin',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#ffffff' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${ar.variable} ${la.variable}`}>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
