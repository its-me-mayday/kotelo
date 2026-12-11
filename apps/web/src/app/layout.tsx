import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { requestLocale } from '../i18n/server';
import './globals.css';

export const metadata: Metadata = {
  title: 'Kotelo',
  description: 'Family document archive',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f3efe6' },
    { media: '(prefers-color-scheme: dark)', color: '#141a17' },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await requestLocale();
  return (
    <html lang={locale}>
      <body className="min-h-dvh text-ink">{children}</body>
    </html>
  );
}
