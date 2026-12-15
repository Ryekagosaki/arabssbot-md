import './globals.css';
import Providers from '../components/Providers';

export const metadata = {
  title: 'ArabsBot MD — WhatsApp Bot SaaS (500+ Commands)',
  description: 'Sewa Bot Grup & Jadibot 8-Digit Pairing Code di arabkoding.my.id'
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className="dark">
      <body className="min-h-screen bg-void text-zinc-100 antialiased selection:bg-neon selection:text-void">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
