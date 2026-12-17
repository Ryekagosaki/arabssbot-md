import Link from 'next/link';
import { Bot, Terminal, Sparkles, ArrowRight, BookOpen } from 'lucide-react';
import {
  GlassPanel,
  BrutalLink,
  StatusBadge,
  DeepScrollStage,
} from '../components/ui';
import CommandProof from '../components/CommandProof';
import ScrollProgress from '../components/motion/ScrollProgress';
import BorderBeam from '../components/motion/BorderBeam';
import AnimatedContent from '../components/motion/AnimatedContent';
import CommandMarquee from '../components/motion/CommandMarquee';
import ArchitectureBeam from '../components/motion/ArchitectureBeam';
import BentoCapabilities from '../components/motion/BentoCapabilities';
import FaqSection from '../components/motion/FaqSection';

export default function HomePage() {
  return (
    <div className="relative min-h-[100svh] bg-void text-ink">
      <ScrollProgress />

      {/* Jump link for keyboard users */}
      <a href="#content" className="jump-link">
        Lewati ke konten utama
      </a>

      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-30 border-b-2 border-white/20 bg-void/90 backdrop-blur-md">
        <nav
          aria-label="Navigasi utama"
          className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3.5"
        >
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center border-2 border-white bg-neon text-void shadow-brutal-white">
              <Bot className="h-6 w-6 stroke-[2.5]" />
            </div>
            <div className="flex items-center">
              <span className="font-display text-lg font-black tracking-tight text-white">
                ARABSBOT
              </span>
              <span className="ml-1.5 rounded-brutal bg-electric px-1.5 py-0.5 font-mono text-xs font-black text-void">
                MD
              </span>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <BrutalLink href="/commands" variant="ghost">
              Commands
            </BrutalLink>
            <BrutalLink href="/login" variant="ghost">
              Masuk
            </BrutalLink>
            <BrutalLink href="/dashboard" variant="primary">
              Dashboard
            </BrutalLink>
          </div>
        </nav>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-5 pb-12 pt-10 sm:pt-14">
        {/* Hero Section */}
        <section
          id="content"
          className="mb-14 grid gap-10 lg:grid-cols-12 lg:items-center"
        >
          <div className="lg:col-span-7">
            <div className="mb-5 inline-flex items-center gap-2 border-2 border-neon/70 bg-neon/10 px-4 py-1.5 font-mono text-xs font-extrabold uppercase tracking-wider text-neon">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>Free Trial Jadibot 24 Jam — Tanpa Kartu Kredit</span>
            </div>

            <h1 className="mb-5 font-display text-4xl font-black leading-[1.03] tracking-tight text-white sm:text-6xl">
              499+ Command WhatsApp Bot.{' '}
              <span className="block text-neon">Instan Pairing.</span>
            </h1>

            <p className="mb-8 max-w-xl text-base leading-relaxed text-zinc-300 sm:text-lg">
              Jalankan bot WhatsApp pakai nomor kamu sendiri lewat{' '}
              <strong className="font-bold text-white">8-Digit Pairing Code</strong>{' '}
              langsung dari browser, atau sewa bot siap pakai untuk menjaga grup kamu 24/7.
            </p>

            <div className="flex flex-wrap gap-4">
              <BrutalLink href="/login">
                Klaim Trial 24 Jam <ArrowRight className="h-5 w-5" />
              </BrutalLink>
              <Link
                href="/commands"
                className="inline-flex min-h-[48px] items-center gap-2 border-2 border-white/30 bg-surface px-6 py-3 text-sm font-black uppercase tracking-wide text-white transition hover:border-electric hover:text-electric"
              >
                <BookOpen className="h-4 w-4" />
                Jelajahi Commands
              </Link>
            </div>
          </div>

          {/* Hero Terminal Card with Sharp Border Beam */}
          <div className="relative lg:col-span-5">
            <GlassPanel className="relative overflow-hidden border-2 border-white/30 p-6 shadow-brutal-cyan">
              <BorderBeam />
              <div className="relative z-10">
                <div className="mb-4 flex items-center justify-between gap-2 border-b-2 border-white/15 pb-3">
                  <div className="flex items-center gap-2 font-mono text-xs font-extrabold text-electric">
                    <Terminal className="h-4 w-4" /> LIVE ORCHESTRATOR
                  </div>
                  <span className="rounded-brutal border border-neon/60 bg-neon/15 px-2.5 py-0.5 font-mono text-xs font-black text-neon">
                    MAX 20 / VPS
                  </span>
                </div>

                <div className="space-y-3 font-mono text-xs text-zinc-200">
                  <p className="text-zinc-400">
                    // 1. Daftar akun -&gt; klaim Trial 24 jam
                  </p>
                  <p>
                    <span className="text-neon">$</span> pairing_mode ={' '}
                    <span className="text-electric">&quot;8-DIGIT-CODE&quot;</span>
                  </p>
                  <p>
                    <span className="text-neon">$</span> commands_loaded ={' '}
                    <span className="font-bold text-white">499+ MODULES</span>
                  </p>
                  <p>
                    <span className="text-neon">$</span> payment ={' '}
                    <span className="text-electric">&quot;TRIPAY QRIS AUTO-ACTIVE&quot;</span>
                  </p>

                  <div className="mt-5 border-2 border-electric/60 bg-void/90 p-4 text-center">
                    <div className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                      Contoh Pairing Code
                    </div>
                    <div className="mt-1.5 text-2xl font-black tracking-[0.25em] text-electric sm:text-3xl">
                      A8K2-9P4M
                    </div>
                  </div>
                </div>
              </div>
            </GlassPanel>
          </div>
        </section>

        {/* Subtle Real Command Marquee */}
        <CommandMarquee />

        {/* 3D Deep Scrolling Stage */}
        <DeepScrollStage />

        {/* Real Architecture Flow (Animated Beam) */}
        <ArchitectureBeam />

        {/* Capabilities Bento Grid */}
        <BentoCapabilities />

        {/* Interactive Command Proof Section */}
        <section aria-labelledby="proof-heading" className="my-20">
          <AnimatedContent>
            <div className="mb-2">
              <p className="brutal-kicker text-neon">Bukti Katalog</p>
              <h2
                id="proof-heading"
                className="mt-2 font-display text-3xl font-black tracking-tight text-white sm:text-4xl"
              >
                Cek kategori command sebelum daftar.
              </h2>
            </div>
          </AnimatedContent>
          <CommandProof />
        </section>

        {/* FAQ */}
        <FaqSection />

        {/* Closing CTA */}
        <section className="closing my-16 border-2 border-white bg-neon p-7 text-void shadow-brutal-white sm:p-12">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-8">
              <span className="font-mono text-xs font-black uppercase tracking-[0.2em] text-void/80">
                Mulai Sekarang
              </span>
              <h2 className="mt-3 font-display text-3xl font-black leading-[1.02] tracking-tight sm:text-5xl">
                Siap mengotomatisasi grup WhatsApp kamu?
              </h2>
              <p className="mt-4 max-w-2xl text-base font-semibold leading-relaxed text-void/90 sm:text-lg">
                499+ command, pairing 8-digit dari browser, dan dashboard satu pintu untuk langganan serta transaksi Tripay QRIS.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <BrutalLink href="/login">
                  Klaim Trial 24 Jam <ArrowRight className="h-5 w-5" />
                </BrutalLink>
                <BrutalLink
                  href="/commands"
                  variant="secondary"
                  className="border-void bg-void text-white shadow-brutal-white hover:text-electric"
                >
                  Lihat Daftar Command
                </BrutalLink>
              </div>
            </div>

            <div className="flex flex-col items-start gap-2.5 lg:col-span-4 lg:items-end">
              <div className="font-mono text-xs font-black uppercase tracking-widest text-void/80">
                Arsitektur Sistem
              </div>
              <StatusBadge className="border-void bg-void text-neon">
                Multi-Worker Node
              </StatusBadge>
              <StatusBadge className="border-void bg-void text-electric">
                Maks 20 Slot / VPS
              </StatusBadge>
              <StatusBadge className="border-void bg-void text-hot">
                Anti-Spam &amp; Kuota Harian
              </StatusBadge>
            </div>
          </div>
        </section>

        <footer className="site-footer mt-12 text-zinc-400">
          <span>ArabsBot MD — WhatsApp Bot SaaS</span>
          <span>© 2026 Arabkoding</span>
        </footer>
      </main>
    </div>
  );
}
