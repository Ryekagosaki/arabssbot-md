import Link from 'next/link';
import { Bot, Terminal, Sparkles, ArrowRight } from 'lucide-react';
import {
  GlassPanel,
  BrutalLink,
  StatusBadge,
  DeepScrollStage
} from '../components/ui';
import CommandProof from '../components/CommandProof';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-5 py-10">
      {/* Jump link for keyboard users */}
      <a href="#content" className="jump-link">
        Skip to content
      </a>

      {/* Top Navbar */}
      <nav className="glass-brutal mb-14 flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b-2 border-white/20 sm:px-6 sm:py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center border-2 border-white bg-neon text-void shadow-brutal-white">
            <Bot className="h-6 w-6 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-lg font-black tracking-tight text-white">ARABSBOT</span>
            <span className="ml-1.5 rounded-brutal bg-electric px-1.5 py-0.5 text-xs font-black text-void">MD</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <BrutalLink href="/commands" variant="ghost" className="px-3 py-2 text-xs sm:px-4 sm:py-3 sm:text-sm">Commands</BrutalLink>
          <BrutalLink href="/login" variant="ghost" className="px-3 py-2 text-xs sm:px-4 sm:py-3 sm:text-sm">
            Masuk
          </BrutalLink>
          <BrutalLink href="/dashboard" variant="primary" className="px-3 py-2 text-xs sm:px-4 sm:py-3 sm:text-sm">
            Dashboard
          </BrutalLink>
        </div>
      </nav>

      {/* Hero Section */}
      <section id="content" className="mb-16 grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <div className="mb-4 inline-flex items-center gap-2 border-2 border-neon/60 bg-neon/10 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-neon">
            <Sparkles className="h-4 w-4" /> Free Trial Jadibot 24 Jam — Tanpa Kartu Kredit
          </div>
          <h1 className="mb-5 text-4xl font-black leading-[1.08] tracking-tight text-white sm:text-6xl">
            499+ Command WhatsApp Bot. <span className="text-neon">Instan Pairing.</span>
          </h1>
          <p className="mb-8 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
            Jalankan bot WhatsApp pakai nomor kamu sendiri lewat <strong className="text-white">8-Digit Pairing Code</strong> langsung dari browser, atau sewa bot siap pakai untuk menjaga grup kamu 24/7.
          </p>
          <div className="flex flex-wrap gap-4">
            <BrutalLink href="/login">
              Klaim Trial 24 Jam <ArrowRight className="h-5 w-5" />
            </BrutalLink>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 border-2 border-white/25 bg-surface px-6 py-3.5 text-base font-bold text-white transition hover:border-electric hover:text-electric"
            >
              Lihat Paket &amp; Slot
            </Link>
          </div>
        </div>

        {/* Hero Terminal Card */}
        <GlassPanel className="lg:col-span-5 p-6">
          <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2 text-xs font-bold text-electric">
              <Terminal className="h-4 w-4" /> LIVE ORCHESTRATOR
            </div>
            <span className="rounded-brutal bg-neon/20 px-2.5 py-0.5 text-xs font-black text-neon">
              MAX 20 SLOTS / VPS
            </span>
          </div>
          <div className="space-y-3 font-mono text-xs text-zinc-300">
            <p className="text-zinc-400">// 1. Daftar akun -&gt; dapat Trial 24 jam</p>
            <p><span className="text-neon">$</span> pairing_mode = <span className="text-electric">&quot;8-DIGIT-CODE&quot;</span></p>
            <p><span className="text-neon">$</span> commands_loaded = <span className="text-white font-bold">499+ MODULES</span></p>
            <p><span className="text-neon">$</span> payment = <span className="text-electric">&quot;TRIPAY QRIS AUTO-ACTIVE&quot;</span></p>
            <div className="mt-4 border-2 border-electric/50 bg-void/80 p-4 text-center">
              <div className="text-[11px] uppercase tracking-widest text-zinc-400">Contoh Pairing Code</div>
              <div className="mt-1 text-2xl font-black tracking-[0.25em] text-electric">A8K2-9P4M</div>
            </div>
          </div>
        </GlassPanel>
      </section>

      {/* 3D Deep Scrolling Stage */}
      <DeepScrollStage />

      {/* Command Proof Section */}
      <section className="mt-16 mb-16">
        <CommandProof />
      </section>

      {/* Closing */}
      <section className="closing border-t-2 border-white pt-12 pb-12 bg-neon text-void">
        <div className="closing-grid grid grid-cols-1 lg:grid-cols-2 gap-6 lg:items-center">
          <div className="closing-copy">
            <span className="closing-number">1</span>
            <h2 className="mb-4 text-3xl font-black leading-[0.98] tracking-tight">
              Siap untuk mengotomatisasi grup WhatsApp kamu?
            </h2>
            <p className="mb-6 text-lg leading-relaxed">
              499+ command, pairing instan, dan dashboard satu pintu untuk langganan dan transaksi. Mulai trial 24 jam tanpa kartu kredit.
            </p>
            <BrutalLink href="/login" className="w-full lg:w-auto">
              Klaim Trial Sekarang <ArrowRight className="h-5 w-5 ml-2" />
            </BrutalLink>
          </div>
          <div className="flex justify-end">
            <div className="text-right">
              <div className="text-[11px] font-black uppercase tracking-widest text-void/80 mb-2">Arsitektur Sistem</div>
              <div className="flex flex-col items-end gap-2">
                <StatusBadge className="border-void bg-void text-neon">Multi-Worker Node</StatusBadge>
                <StatusBadge className="border-void bg-void text-electric">Maks 20 Slot / VPS</StatusBadge>
                <StatusBadge className="border-void bg-void text-hot">Anti-Spam & Kuota Harian</StatusBadge>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="site-footer mt-12">
        <span>ArabsBot MD — WhatsApp Bot SaaS</span>
        <span>© 2026 Arabkoding</span>
      </footer>
    </main>
  );
}
