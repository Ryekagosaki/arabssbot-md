'use client';

import { useEffect } from 'react';
import { BrutalLink } from '../components/ui';

export default function ErrorPage({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      className="min-h-[100svh] flex flex-col items-center justify-center p-8 text-center"
    >
      <h1 className="text-neon text-4xl font-display font-bold mb-4">Terjadi kesalahan</h1>
      <p className="text-zinc-400 mb-8">Maaf, terjadi gangguan saat memuat halaman ini. Silakan coba lagi.</p>

      <button
        onClick={reset}
        className="brutal-btn font-display text-sm uppercase tracking-wide mt-4"
      >
        Coba Lagi
      </button>

      <BrutalLink href="/" variant="ghost" className="brutal-btn font-display text-sm uppercase tracking-wide mx-2">
        Kembali ke Beranda
      </BrutalLink>
    </div>
  );
}