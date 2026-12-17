const ITEMS = [
  '.sticker',
  '.ytmp3',
  '.ytmp4',
  '.tiktok',
  '.gemini',
  '.gpt',
  '.ringkas',
  '.welcome',
  '.tagall',
  '.play',
  '.qr',
  '.shortlink',
  '.translate',
  '.quiz',
  '.poll',
  '.compress',
];

export default function CommandMarquee() {
  return (
    <section
      aria-label="Contoh command ArabssBot MD"
      className="marquee-shell relative mb-16 overflow-hidden border-y-2 border-white/25 bg-surface py-3"
    >
      <div className="marquee-track flex w-max items-center gap-6">
        {[...ITEMS, ...ITEMS].map((cmd, idx) => (
          <span
            key={`${cmd}-${idx}`}
            aria-hidden={idx >= ITEMS.length}
            className="inline-flex items-center gap-2 font-mono text-xs font-extrabold tracking-wider text-zinc-200"
          >
            <span className="h-1.5 w-1.5 bg-neon" />
            <span>{cmd}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
