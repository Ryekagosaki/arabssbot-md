import { Smartphone, KeyRound, Server, Bot } from 'lucide-react';
import AnimatedContent from './AnimatedContent';

const NODES = [
  {
    step: '01',
    title: 'Nomor WhatsApp',
    detail: 'Pakai nomor sendiri atau sewa bot siap jalan.',
    icon: Smartphone,
    accent: 'text-neon border-neon',
  },
  {
    step: '02',
    title: '8-Digit Pairing',
    detail: 'Tautkan perangkat dari browser tanpa scan QR ribet.',
    icon: KeyRound,
    accent: 'text-electric border-electric',
  },
  {
    step: '03',
    title: 'VPS Orchestrator',
    detail: 'Kontrol sesi, batas kuota harian, & maks 20 slot/VPS.',
    icon: Server,
    accent: 'text-neon border-neon',
  },
  {
    step: '04',
    title: 'Bot Worker 24/7',
    detail: '499+ modul command aktif melayani grup otomatis.',
    icon: Bot,
    accent: 'text-electric border-electric',
  },
];

export default function ArchitectureBeam() {
  return (
    <section
      aria-labelledby="arch-heading"
      className="my-20 border-2 border-white/20 bg-surface p-6 sm:p-10 shadow-brutal-white"
    >
      <AnimatedContent>
        <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="brutal-kicker text-electric">Alur Koneksi Nyata</p>
            <h2
              id="arch-heading"
              className="mt-2 font-display text-3xl font-black tracking-tight text-white sm:text-4xl"
            >
              Dari browser langsung aktif di WhatsApp.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-zinc-400">
            Arsitektur multi-worker terpisah menjaga sesi tetap terisolasi dan mudah dipantau dari dashboard.
          </p>
        </div>
      </AnimatedContent>

      <div className="relative grid grid-cols-1 gap-6 md:grid-cols-4 md:gap-5">
        {/* Horizontal SVG beam on desktop */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1000 12"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-8 top-[2.35rem] hidden h-3 w-[calc(100%-4rem)] md:block"
        >
          <line
            x1="0"
            y1="6"
            x2="1000"
            y2="6"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="2"
          />
          <line
            x1="0"
            y1="6"
            x2="1000"
            y2="6"
            stroke="#a3e635"
            strokeWidth="3"
            strokeDasharray="18 22"
            className="arch-beam-flow"
          />
        </svg>

        {NODES.map((node, index) => {
          const Icon = node.icon;
          return (
            <AnimatedContent key={node.step} delay={index * 70}>
              <div className="relative z-10 flex h-full flex-col border-2 border-white/25 bg-void p-5 transition hover:border-neon">
                <div className="mb-4 flex items-center justify-between">
                  <div
                    className={`flex h-11 w-11 items-center justify-center border-2 bg-surface ${node.accent}`}
                  >
                    <Icon className="h-5 w-5 stroke-[2.2]" />
                  </div>
                  <span className="font-mono text-xs font-black tracking-widest text-zinc-400">
                    {node.step}
                  </span>
                </div>
                <h3 className="font-display text-lg font-black text-white">
                  {node.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  {node.detail}
                </p>
              </div>
            </AnimatedContent>
          );
        })}
      </div>
    </section>
  );
}
