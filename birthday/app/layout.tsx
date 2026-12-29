import type { Metadata, Viewport } from 'next';
import { Suspense, type ReactNode } from 'react';
import { SessionKeeper } from '@/components/SessionKeeper';
import { supabaseServer } from '@/lib/supabase/server';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Birthday Wishlist', template: '%s · Birthday Wishlist' },
  description: 'Make your birthday list, send the link, and let everyone claim gifts in secret.',
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  manifest: '/manifest.webmanifest',
  other: { 'apple-mobile-web-app-title': 'Birthday List' },
};
export const viewport: Viewport = { themeColor: '#ff4f8b', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { data: { user } } = await supabaseServer().auth.getUser();
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600&family=Figtree:wght@400;500;600;700&display=swap" />
      </head>
      <body>
        <Suspense fallback={null}><SessionKeeper userId={user?.id ?? null} /></Suspense>
        {children}
      </body>
    </html>
  );
}
