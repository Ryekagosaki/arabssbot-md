import Link from 'next/link';
import { Bot, Zap, ShieldCheck, Terminal, Sparkles, ArrowRight } from 'lucide-react';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-5 py-10">
      {/* Top Navbar */}
      <nav className="glass-brutal mb-14 flex items-center justify-between rounded-2xl px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-white bg-neon text-void shadow-brutal-white">
            <Bot className="h-6 w-6 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-lg font-black tracking-tight text-white">ARABSBOT</span>
            <span className="ml-1.5 rounded bg-electric px-1.5 py-0.5 text-xs font-black text-void">MD</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-xl border-2 border-white/25 px-4 py-2 text-sm font-bold text-zinc-200 transition hover:border-neon hover:text-neon"
          >
            Masuk
          </Link>
          <Link
            href="/dashboard"
            className="rounded-xl border-2 border-void bg-neon px-4 py-2 text-sm font-black text-void shadow-brutal-white transition hover:-translate-y-0.5"
          >
            Dashboard
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="mb-16 grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border-2 border-neon/60 bg-neon/10 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-neon">
            <Sparkles className="h-4 w-4" /> Free Trial Jadibot 24 Jam — Tanpa Kartu Kredit
          </div>
          <h1 className="mb-5 text-4xl font-black leading-[1.08] tracking-tight text-white sm:text-6xl">
            500+ Command WhatsApp Bot. <span className="text-neon">Instan Pairing.</span>
          </h1>
          <p className="mb-8 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
            Jalankan bot WhatsApp pakai nomor kamu sendiri lewat <strong className="text-white">8-Digit Pairing Code</strong> langsung dari browser, atau sewa bot siap pakai untuk menjaga grup kamu 24/7.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-white bg-neon px-6 py-3.5 text-base font-black text-void shadow-brutal-white transition hover:-translate-y-0.5"
            >
              Klaim Trial 24 Jam <ArrowRight className="h-5 w-5" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-white/25 bg-surface px-6 py-3.5 text-base font-bold text-white transition hover:border-electric hover:text-electric"
            >
              Lihat Paket &amp; Slot
            </Link>
          </div>
        </div>

        {/* Hero Terminal Card */}
        <div className="glass-brutal rounded-2xl p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2 text-xs font-bold text-electric">
              <Terminal className="h-4 w-4" /> LIVE ORCHESTRATOR
            </div>
            <span className="rounded-md bg-neon/20 px-2.5 py-0.5 text-xs font-black text-neon">
              MAX 20 SLOTS / VPS
            </span>
          </div>
          <div className="space-y-3 font-mono text-xs text-zinc-300">
            <p className="text-zinc-500">// 1. Daftar akun -&gt; dapat Trial 24 jam</p>
            <p><span className="text-neon">$</span> pairing_mode = <span className="text-electric">&quot;8-DIGIT-CODE&quot;</span></p>
            <p><span className="text-neon">$</span> commands_loaded = <span className="text-white font-bold">500+ MODULES</span></p>
            <p><span className="text-neon">$</span> payment = <span className="text-electric">&quot;TRIPAY QRIS AUTO-ACTIVE&quot;</span></p>
            <div className="mt-4 rounded-xl border-2 border-electric/50 bg-void/80 p-4 text-center">
              <div className="text-[11px] uppercase tracking-widest text-zinc-400">Contoh Pairing Code</div>
              <div className="mt-1 text-2xl font-black tracking-[0.25em] text-electric">A8K2-9P4M</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2 Modes */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="glass-brutal rounded-2xl p-7">
          <div className="mb-3 inline-flex rounded-xl border-2 border-neon bg-neon/15 p-2.5 text-neon">
            <Zap className="h-6 w-6" />
          </div>
          <h2 className="mb-2 text-2xl font-black text-white">Jadibot (Nomor Sendiri)</h2>
          <p className="mb-4 text-sm text-zinc-400">
            Pakai nomor WhatsApp kamu sendiri. Cukup masukkan nomor di dashboard, klik Start, dan masukkan 8-digit Pairing Code di WA Linked Devices.
          </p>
          <ul className="space-y-1.5 text-sm font-semibold text-zinc-300">
            <li>• Custom Nama Bot &amp; Prefix sesuka hati</li>
            <li>• Simpan API Key AI terenkripsi AES-256-GCM</li>
            <li>• Gratis Trial 24 Jam untuk pengguna baru</li>
          </ul>
        </div>

        <div className="glass-brutal rounded-2xl p-7" style={{ boxShadow: '5px 5px 0px 0px #22D3EE' }}>
          <div className="mb-3 inline-flex rounded-xl border-2 border-electric bg-electric/15 p-2.5 text-electric">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h2 className="mb-2 text-2xl font-black text-white">Sewa Bot Grup</h2>
          <p className="mb-4 text-sm text-zinc-400">
            Bot utama milik server langsung join ke grup WhatsApp kamu. Anti-Link, Anti-Toxic, Anti-Spam, Downloader, Game RPG, dan AI aktif otomatis.
          </p>
          <ul className="space-y-1.5 text-sm font-semibold text-zinc-300">
            <li>• Aktif otomatis setelah pembayaran Tripay lunas</li>
            <li>• Pilihan durasi 7 hari hingga 6 bulan (180 hari)</li>
            <li>• Stabil 24/7 di VPS Linux + Auto-Reconnect</li>
          </ul>
        </div>
      </section>
    </main>
  );
}
