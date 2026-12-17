'use client';

import { useState, useEffect } from 'react';
import { signIn, getProviders } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Bot, Sparkles } from 'lucide-react';
import styles from './login.module.css';
import {
  GlassPanel,
  BrutalButton
} from '../../components/ui';

export default function LoginPage() {
  const router = useRouter();
  const [hasGoogle, setHasGoogle] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    async function loadProviders() {
      try {
        const providers = await getProviders();

        if (mounted) {
          setHasGoogle(Boolean(providers?.google));
        }
      } catch (error) {
        console.error('[Login] Failed to load providers:', error);

        if (mounted) {
          setHasGoogle(false);
        }
      }
    }

    loadProviders();

    return () => {
      mounted = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();

    if (loading || googleLoading) return;

    setLoading(true);
    setError('');

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const normalizedName = name.trim();

      if (!normalizedEmail) {
        throw new Error('Email wajib diisi.');
      }

      if (mode === 'register') {
        if (!normalizedName) {
          throw new Error('Nama wajib diisi.');
        }

        if (password.length < 6) {
          throw new Error('Password minimal 6 karakter.');
        }

        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: normalizedName,
            email: normalizedEmail,
            password
          })
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(
            data.error || 'Registrasi gagal. Silakan coba kembali.'
          );
        }
      }

      const loginRes = await signIn('credentials', {
        email: normalizedEmail,
        password,
        redirect: false
      });

      if (!loginRes || loginRes.error) {
        throw new Error('Email atau password salah.');
      }

      if (loginRes.ok) {
        router.replace('/dashboard');
        router.refresh();
        return;
      }

      throw new Error('Login gagal. Silakan coba kembali.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan. Silakan coba kembali.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    if (loading || googleLoading) return;

    setGoogleLoading(true);
    setError('');

    try {
      await signIn('google', {
        callbackUrl: '/dashboard'
      });
    } catch (err) {
      setError('Google OAuth gagal. Silakan coba kembali.');
      setGoogleLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <Link href="/" className="mb-6 flex items-center justify-center gap-2 text-xl font-black text-white">
        <Bot className="h-7 w-7 text-neon" /> ARABSBOT <span className="text-electric">MD</span>
      </Link>

      <GlassPanel className="p-7">
        <div className={`mb-5 flex ${styles.tabBtn} border-2 border-white/15 bg-void p-1`}>
          <button
            type="button"
            aria-pressed={mode === 'login'}
            onClick={() => { setMode('login'); setError(''); }}
            className={`flex-1 py-2 text-sm font-black transition ${
              mode === 'login' ? 'bg-neon text-void' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            aria-pressed={mode === 'register'}
            onClick={() => { setMode('register'); setError(''); }}
            className={`flex-1 py-2 text-sm font-black transition ${
              mode === 'register' ? 'bg-electric text-void' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Daftar + Trial 24h
          </button>
        </div>

        {mode === 'register' && (
          <div className="mb-4 flex items-center gap-2 rounded-brutal border border-neon/40 bg-neon/10 px-3 py-2 text-xs font-bold text-neon">
            <Sparkles className="h-4 w-4 shrink-0" /> Akun baru langsung dapat 1x Free Trial Jadibot 24 Jam!
          </div>
        )}

        {error && (
          <div role="alert" className={`mb-4 ${styles.errorMessage}`}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="register-name" className="mb-1 block text-xs font-bold uppercase text-zinc-400">
                Nama
              </label>
              <input
                id="register-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Azmi"
                className={`w-full ${styles.inputField}`}
              />
            </div>
          )}

          <div>
            <label htmlFor={`${mode}-email`} className="mb-1 block text-xs font-bold uppercase text-zinc-400">
              Email
            </label>
            <input
              id={`${mode}-email`}
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="kamu@email.com"
              className={`w-full ${styles.inputField}`}
            />
          </div>

          <div>
            <label htmlFor={`${mode}-password`} className="mb-1 block text-xs font-bold uppercase text-zinc-400">
              Password
            </label>
            <input
              id={`${mode}-password`}
              type="password"
              required
              minLength={6}
              aria-describedby={`${mode}-password-hint`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className={`w-full ${styles.inputField}`}
            />
            <span id={`${mode}-password-hint`} className="sr-only">
              Minimal 6 karakter
            </span>
          </div>

          <BrutalButton
            type="submit"
            disabled={loading || googleLoading}
            className={`w-full ${styles.btnPrimary}`}
          >
            {loading ? 'Memproses...' : mode === 'login' ? 'Masuk ke Dashboard' : 'Buat Akun & Klaim Trial'}
          </BrutalButton>
        </form>

        {hasGoogle && (
          <>
            <div className="my-5 flex items-center gap-3 text-xs font-bold text-zinc-400">
              <div className="h-px flex-1 bg-white/15" /> ATAU <div className="h-px flex-1 bg-white/15" />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading || googleLoading}
              className="w-full rounded-brutal border-2 border-white/25 bg-surface py-2.5 text-sm font-bold text-white transition hover:border-electric hover:text-electric"
            >
              {googleLoading ? 'Memproses...' : 'Lanjutkan dengan Google OAuth'}
            </button>
          </>
        )}
      </GlassPanel>
    </main>
  );
}