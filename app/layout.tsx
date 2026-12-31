import type { Metadata, Viewport } from 'next';
import { Suspense, type ReactNode } from 'react';
import { SessionKeeper } from '@/components/auth/SessionKeeper';
import { DecorProvider, FooterParade, type DecorCharacter } from '@/components/character/Decor';
import { SiteHeader } from '@/components/site/SiteHeader';
import { getSessionUser } from '@/lib/supabase/server';
import '@/styles.css';
import '@/festive.css';
import '@/app.css';
import '@/character.css';
import '@/sizing.css';
import '@/birthday.css';

// Public address for link previews. On Vercel this is filled in automatically.
const site =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'Our Christmas', template: '%s · Our Christmas' },
  description: 'Family Christmas wishlists with secret gift claiming, so nobody buys the same present and nobody spoils the surprise.',
  openGraph: { siteName: 'Our Christmas', type: 'website' },
  // Home-screen and tab icon: a Christmas tree with presents under it.
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  manifest: '/manifest.webmanifest',
  other: { 'apple-mobile-web-app-title': 'Our Christmas' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0d3b27' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { db, user } = await getSessionUser();
  const decor: DecorCharacter[] = user ? (((await db.rpc('get_decor_characters')).data as DecorCharacter[] | null) ?? []) : [];
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gloock&family=Figtree:wght@400;500;600;700&display=swap" />
      </head>
      <body>
        <DecorProvider characters={decor}>
          <Suspense fallback={null}><SessionKeeper userId={user?.id ?? null} /></Suspense>
          <SiteHeader />
          {children}
          <FooterParade />
          <footer className="site-foot">Our Christmas · made for families who’d rather be surprised</footer>
        </DecorProvider>
      </body>
    </html>
  );
}
