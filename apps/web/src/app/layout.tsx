import type { Metadata, Viewport } from 'next';
import { Instrument_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { messages } from '@/messages/pt-BR';
import { Providers } from './providers';
import './globals.css';

// Uma família para tudo: texto, títulos e números (DESIGN §3, 03/12/2026).
const instrument = Instrument_Sans({ subsets: ['latin'], variable: '--font-instrument' });

const productionDomain = process.env['VERCEL_PROJECT_PRODUCTION_URL'];
const appUrl =
  process.env['APP_URL'] ??
  (productionDomain ? `https://${productionDomain}` : 'http://localhost:3000');

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: messages.brand, template: `%s · ${messages.brand}` },
  description: messages.tagline,
  icons: {
    icon: [16, 32, 48].map((size) => ({
      url: `/favicon-${size}.png`,
      sizes: `${size}x${size}`,
      type: 'image/png',
    })),
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  openGraph: {
    title: messages.brand,
    description: messages.tagline,
    images: [{ url: '/ordely-open-graph.png', width: 1200, height: 630 }],
    locale: 'pt_BR',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#11151b' },
    { media: '(prefers-color-scheme: dark)', color: '#06080a' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={instrument.variable}>
      <body>
        <a href="#conteudo" className="skip-link">
          Ir para o conteúdo
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
