import './globals.css';
import Providers from '../components/Providers';
import { Inter, Space_Grotesk, JetBrains_Mono } from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
  weight: ['400', '500', '600', '700', '800', '900'],
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
  weight: ['400', '500', '600', '700'],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
  weight: ['400', '500', '600', '700', '800'],
});

export const metadata = {
  title: 'ArabsBot MD — WhatsApp Bot SaaS (499 Commands)',
  description: 'Sewa Bot Grup & Jadibot 8-Digit Pairing Code di arabkoding.my.id',
  metadataBase: new URL(process.env.NEXTAUTH_URL || 'https://arabkoding.my.id'),
  openGraph: {
    title: 'ArabsBot MD — WhatsApp Bot SaaS',
    description: 'Sewa Bot Grup & Jadibot 8-Digit Pairing Code di arabkoding.my.id',
    type: 'website',
    locale: 'id_ID',
    siteName: 'ArabsBot MD'
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ArabsBot MD — WhatsApp Bot SaaS',
    description: 'Sewa Bot Grup & Jadibot 8-Digit Pairing Code di arabkoding.my.id'
  },
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg'
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-[100svh] bg-void text-zinc-100 antialiased selection:bg-neon selection:text-void">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
