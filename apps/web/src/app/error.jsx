'use client';

import { useEffect } from 'react';
import { BrutalLink } from '../components/ui';

export function ErrorBoundary({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      className="bg-void border-2 border-hot rounded-brutal shadow-none"
      style={{
        borderRadius: '0px',
        boxShadow: 'none'
      }}
    >
      <div className="min-h-screen p-8">
        <h1 className="text-neon text-4xl font-display font-bold mb-4">Terjadi kesalahan</h1>
        <p className="text-zinc-400 mb-8">Something went wrong. Please try again.</p>

        <button
          onClick={reset}
          className="brutal-btn font-display text-sm uppercase tracking-wide mt-8"
        >
          Coba Lagi
        </button>

        <BrutalLink href="/" variant="ghost" className="brutal-btn font-display text-sm uppercase tracking-wide mt-4">
          Kembali ke Beranda
        </BrutalLink>
      </div>
    </div>
  );
}

export default function ErrorPage({ errorInfo }) {
  return null;
}