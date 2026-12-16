import { BrutalLink } from '../components/ui';

export default function NotFoundPage() {
  return (
    <div
      className="bg-void border-2 border-hot rounded-brutal shadow-none"
      style={{
        borderRadius: '0px',
        boxShadow: 'none'
      }}
    >
      <div className="min-h-screen p-8 flex flex-col items-center gap-4">
        <h1 className="text-neon text-6xl font-display font-bold">404</h1>
        <p className="text-zinc-400 mb-6">Halaman tidak ditemukan</p>

        <BrutalLink href="/" variant="ghost" className="brutal-btn font-display text-sm uppercase tracking-wide">
          Kembali ke Beranda
        </BrutalLink>

        <BrutalLink href="/commands" variant="ghost" className="brutal-btn font-display text-sm uppercase tracking-wide">
          Lihat Commands
        </BrutalLink>
      </div>
    </div>
  );
}