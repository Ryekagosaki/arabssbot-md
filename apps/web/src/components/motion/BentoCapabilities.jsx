import { Terminal, ShieldCheck, QrCode, Layers, Clock, Cpu } from 'lucide-react';
import AnimatedContent from './AnimatedContent';

export default function BentoCapabilities() {
  return (
    <section aria-labelledby="bento-heading" className="my-20">
      <AnimatedContent>
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="brutal-kicker text-neon">Kapabilitas Inti</p>
            <h2
              id="bento-heading"
              className="mt-2 font-display text-3xl font-black tracking-tight text-white sm:text-4xl"
            >
              Dirancang untuk stabil, bukan sekadar ramai efek.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-zinc-400">
            Seluruh angka dan fitur di bawah mengikuti spesifikasi aktif di codebase saat ini.
          </p>
        </div>
      </AnimatedContent>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
        {/* Big feature */}
        <AnimatedContent className="md:col-span-7">
          <div className="flex h-full flex-col justify-between border-2 border-white bg-surface p-7 shadow-brutal-white">
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-11 w-11 items-center justify-center border-2 border-neon bg-neon/10 text-neon">
                <Terminal className="h-5 w-5" />
              </div>
              <span className="font-mono text-xs font-black uppercase tracking-wider text-neon">
                10 Kategori
              </span>
            </div>
            <div className="mt-8">
              <div className="font-display text-5xl font-black leading-none tracking-tight text-white sm:text-6xl">
                499<span className="text-neon">+</span>
              </div>
              <h3 className="mt-3 font-display text-xl font-black text-white">
                Modul Command Siap Pakai
              </h3>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-zinc-400">
                AI, Downloader, Group moderation, Games, Media, Music, Search, Dev, Owner, dan Tools — langsung terbaca di katalog interaktif.
              </p>
            </div>
          </div>
        </AnimatedContent>

        {/* Payment */}
        <AnimatedContent delay={60} className="md:col-span-5">
          <div className="flex h-full flex-col justify-between border-2 border-electric bg-surface p-7 shadow-brutal-cyan">
            <div className="flex h-11 w-11 items-center justify-center border-2 border-electric bg-electric/10 text-electric">
              <QrCode className="h-5 w-5" />
            </div>
            <div className="mt-8">
              <h3 className="font-display text-2xl font-black text-white">
                Tripay QRIS Otomatis
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Pembayaran diverifikasi lewat webhook untuk mengaktifkan paket tanpa menunggu konfirmasi manual.
              </p>
            </div>
          </div>
        </AnimatedContent>

        {/* Slots */}
        <AnimatedContent delay={100} className="md:col-span-4">
          <div className="flex h-full flex-col justify-between border-2 border-white/25 bg-void p-6 transition hover:border-neon">
            <Cpu className="h-5 w-5 text-neon" />
            <div className="mt-6">
              <div className="font-display text-3xl font-black text-white">20 Slot</div>
              <h3 className="mt-1 font-display text-base font-black text-zinc-200">
                Batas Aman per VPS
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Pembatasan kapasitas agar worker tidak saling berebut RAM dan CPU.
              </p>
            </div>
          </div>
        </AnimatedContent>

        {/* Trial */}
        <AnimatedContent delay={140} className="md:col-span-4">
          <div className="flex h-full flex-col justify-between border-2 border-white/25 bg-void p-6 transition hover:border-electric">
            <Clock className="h-5 w-5 text-electric" />
            <div className="mt-6">
              <div className="font-display text-3xl font-black text-white">24 Jam</div>
              <h3 className="mt-1 font-display text-base font-black text-zinc-200">
                Free Trial Jadibot
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Coba langsung dari dashboard tanpa kartu kredit sebelum memutuskan langganan.
              </p>
            </div>
          </div>
        </AnimatedContent>

        {/* Multi-worker + Quota */}
        <AnimatedContent delay={180} className="md:col-span-4">
          <div className="flex h-full flex-col justify-between border-2 border-white/25 bg-void p-6 transition hover:border-hot">
            <div className="flex items-center gap-3">
              <Layers className="h-5 w-5 text-hot" />
              <ShieldCheck className="h-5 w-5 text-neon" />
            </div>
            <div className="mt-6">
              <div className="font-display text-3xl font-black text-white">WIB</div>
              <h3 className="mt-1 font-display text-base font-black text-zinc-200">
                Multi-Worker &amp; Kuota Harian
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Sesi bot terisolasi dengan kontrol anti-spam dan reset kuota sesuai zona waktu Indonesia.
              </p>
            </div>
          </div>
        </AnimatedContent>
      </div>
    </section>
  );
}
