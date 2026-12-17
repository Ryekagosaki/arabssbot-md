'use client';

import { useState, useEffect } from 'react';
import { signIn, getProviders } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Bot,
  Sparkles,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  KeyRound,
  QrCode,
} from 'lucide-react';
import styles from './login.module.css';
import { GlassPanel, BrutalButton } from '../../components/ui';
import BorderBeam from '../../components/motion/BorderBeam';

export default function LoginPage() {
  const router = useRouter();
  const [hasGoogle, setHasGoogle] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      } catch (err) {
        console.error('[Login] Failed to load providers:', err);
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
            password,
          }),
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
        redirect: false,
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
        callbackUrl: '/dashboard',
      });
    } catch {
      setError('Google OAuth gagal. Silakan coba kembali.');
      setGoogleLoading(false);
    }
  }

  const isBusy = loading || googleLoading;

  return (
    <div className="min-h-[100svh] bg-void text-ink">
      <div className="mx-auto flex min-h-[100svh] max-w-5xl flex-col justify-center px-5 py-10">
        {/* Top Back Navigation */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-3 text-white transition hover:text-neon"
          >
            <span className="flex h-10 w-10 items-center justify-center border-2 border-white bg-neon text-void shadow-brutal-white">
              <Bot className="h-6 w-6 stroke-[2.5]" />
            </span>
            <span className="font-display text-lg font-black tracking-tight">
              ARABSBOT{' '}
              <span className="ml-1 inline-block rounded-brutal bg-electric px-1.5 py-0.5 font-mono text-xs font-black text-void">
                MD
              </span>
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center gap-2 border-2 border-white/25 bg-surface px-4 py-2 font-mono text-xs font-extrabold uppercase tracking-wider text-zinc-200 transition hover:border-electric hover:text-electric"
          >
            <ArrowLeft className="h-4 w-4" /> Kembali ke Beranda
          </Link>
        </div>

        <main className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Context Column (Desktop) */}
          <aside className="hidden lg:col-span-5 lg:flex lg:flex-col lg:gap-5">
            <div className="border-2 border-white/20 bg-surface p-7 shadow-brutal-white">
              <p className="brutal-kicker text-electric">Akses Dashboard</p>
              <h1 className="mt-3 font-display text-3xl font-black leading-[1.06] tracking-tight text-white">
                {mode === 'login'
                  ? 'Kelola bot WhatsApp dalam satu pintu.'
                  : 'Aktifkan Free Trial Jadibot 24 jam.'}
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-zinc-300">
                {mode === 'login'
                  ? 'Pantau status worker, salin 8-Digit Pairing Code, dan atur langganan kamu langsung dari browser.'
                  : 'Daftar tanpa kartu kredit. Coba langsung 499+ command sebelum memutuskan berlangganan.'}
              </p>

              <ul className="mt-6 space-y-3 border-t-2 border-white/10 pt-5 text-sm text-zinc-300">
                <li className="flex items-start gap-3">
                  <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-neon" />
                  <span>Pairing 8-digit langsung dari dashboard</span>
                </li>
                <li className="flex items-start gap-3">
                  <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-electric" />
                  <span>Pembayaran Tripay QRIS terverifikasi otomatis</span>
                </li>
                <li className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-neon" />
                  <span>Batas aman 20 slot per VPS &amp; kuota harian WIB</span>
                </li>
              </ul>

              <div className="mt-6 border-t-2 border-white/10 pt-5">
                <Link
                  href="/commands"
                  className="font-mono text-xs font-extrabold uppercase tracking-wider text-electric hover:underline"
                >
                  Lihat daftar 499+ command →
                </Link>
              </div>
            </div>
          </aside>

          {/* Right Auth Form Card */}
          <section
            aria-label={mode === 'login' ? 'Formulir masuk' : 'Formulir pendaftaran'}
            className="lg:col-span-7"
          >
            <GlassPanel className="relative overflow-hidden border-2 border-white/30 p-6 shadow-brutal-cyan sm:p-8">
              <BorderBeam />
              <div className="relative z-10">
                <div className="mb-5 lg:hidden">
                  <h1 className="font-display text-2xl font-black tracking-tight text-white">
                    {mode === 'login' ? 'Masuk ke ArabsBot MD' : 'Daftar & Klaim Trial'}
                  </h1>
                  <p className="mt-1 text-sm text-zinc-400">
                    {mode === 'login'
                      ? 'Akses dashboard, pairing code, dan status bot kamu.'
                      : 'Akun baru langsung dapat 1x Free Trial 24 jam.'}
                  </p>
                </div>

                {/* Mode Switcher */}
                <div
                  role="group"
                  aria-label="Pilih mode autentikasi"
                  className={`mb-6 flex ${styles.tabBtn} border-2 border-white/20 bg-void p-1`}
                >
                  <button
                    type="button"
                    aria-pressed={mode === 'login'}
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className={`min-h-[44px] flex-1 py-2 text-sm font-black uppercase tracking-wide transition ${
                      mode === 'login'
                        ? 'bg-neon text-void'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === 'register'}
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                    className={`min-h-[44px] flex-1 py-2 text-sm font-black uppercase tracking-wide transition ${
                      mode === 'register'
                        ? 'bg-electric text-void'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    Daftar + Trial 24h
                  </button>
                </div>

                {mode === 'register' && (
                  <div className="mb-5 flex items-center gap-2.5 rounded-brutal border-2 border-neon/50 bg-neon/10 px-3.5 py-2.5 text-xs font-bold text-neon">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>
                      Akun baru langsung dapat 1x Free Trial Jadibot 24 Jam — tanpa kartu kredit.
                    </span>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className={`mb-5 ${styles.errorMessage}`}
                  >
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === 'register' && (
                    <div>
                      <label
                        htmlFor="register-name"
                        className="mb-1.5 block font-mono text-xs font-extrabold uppercase tracking-wider text-zinc-300"
                      >
                        Nama Lengkap
                      </label>
                      <input
                        id="register-name"
                        name="name"
                        type="text"
                        required
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Azmi"
                        className={`min-h-[46px] w-full ${styles.inputField}`}
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor={`${mode}-email`}
                      className="mb-1.5 block font-mono text-xs font-extrabold uppercase tracking-wider text-zinc-300"
                    >
                      Email
                    </label>
                    <input
                      id={`${mode}-email`}
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="kamu@email.com"
                      className={`min-h-[46px] w-full ${styles.inputField}`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`${mode}-password`}
                      className="mb-1.5 block font-mono text-xs font-extrabold uppercase tracking-wider text-zinc-300"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id={`${mode}-password`}
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete={
                          mode === 'login' ? 'current-password' : 'new-password'
                        }
                        aria-describedby={`${mode}-password-hint`}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className={`min-h-[46px] w-full pr-12 ${styles.inputField}`}
                      />
                      <button
                        type="button"
                        aria-label={
                          showPassword
                            ? 'Sembunyikan password'
                            : 'Lihat password'
                        }
                        aria-pressed={showPassword}
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-zinc-400 transition hover:text-neon"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <p
                      id={`${mode}-password-hint`}
                      className="mt-1.5 text-xs text-zinc-400"
                    >
                      {mode === 'register'
                        ? 'Gunakan minimal 6 karakter.'
                        : 'Masukkan password akun yang sudah terdaftar.'}
                    </p>
                  </div>

                  <BrutalButton
                    type="submit"
                    disabled={isBusy}
                    className={`mt-2 min-h-[48px] w-full ${styles.btnPrimary}`}
                  >
                    {loading
                      ? 'Memproses...'
                      : mode === 'login'
                        ? 'Masuk ke Dashboard'
                        : 'Buat Akun & Klaim Trial'}
                  </BrutalButton>
                </form>

                {hasGoogle && (
                  <>
                    <div className="my-5 flex items-center gap-3 font-mono text-xs font-bold text-zinc-400">
                      <div className="h-px flex-1 bg-white/15" />
                      <span>ATAU</span>
                      <div className="h-px flex-1 bg-white/15" />
                    </div>

                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={isBusy}
                      className="min-h-[46px] w-full rounded-brutal border-2 border-white/25 bg-surface py-2.5 text-sm font-bold text-white transition hover:border-electric hover:text-electric disabled:opacity-55"
                    >
                      {googleLoading
                        ? 'Memproses...'
                        : 'Lanjutkan dengan Google OAuth'}
                    </button>
                  </>
                )}
              </div>
            </GlassPanel>
          </section>
        </main>
      </div>
    </div>
  );
}
