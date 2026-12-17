import { ChevronDown } from 'lucide-react';
import AnimatedContent from './AnimatedContent';

const FAQS = [
  {
    q: 'Bagaimana cara menautkan nomor WhatsApp?',
    a: 'Masuk ke dashboard, buat instance bot, lalu masukkan 8-Digit Pairing Code di menu Perangkat Tertaut pada aplikasi WhatsApp kamu.',
  },
  {
    q: 'Apakah harus pakai kartu kredit untuk coba gratis?',
    a: 'Tidak. Setiap akun baru dapat mencoba Free Trial Jadibot 24 jam tanpa kartu kredit.',
  },
  {
    q: 'Bagaimana proses aktivasi setelah bayar paket?',
    a: 'Pembayaran via Tripay QRIS diproses lewat webhook otomatis sehingga status langganan langsung diperbarui di dashboard.',
  },
  {
    q: 'Kenapa ada batas 20 slot per VPS?',
    a: 'Batas tersebut menjaga performa memori dan koneksi setiap bot worker tetap stabil dan tidak saling mengganggu.',
  },
];

export default function FaqSection() {
  return (
    <section aria-labelledby="faq-heading" className="my-20">
      <AnimatedContent>
        <div className="mb-8">
          <p className="brutal-kicker text-electric">FAQ</p>
          <h2
            id="faq-heading"
            className="mt-2 font-display text-3xl font-black tracking-tight text-white sm:text-4xl"
          >
            Pertanyaan yang paling sering ditanyakan.
          </h2>
        </div>
      </AnimatedContent>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {FAQS.map((item, idx) => (
          <AnimatedContent key={item.q} delay={idx * 50}>
            <details className="faq-item group border-2 border-white/25 bg-surface open:border-neon">
              <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 p-5 font-display text-base font-black text-white">
                <span>{item.q}</span>
                <ChevronDown className="h-5 w-5 shrink-0 text-neon transition-transform duration-150 group-open:rotate-180" />
              </summary>
              <div className="border-t-2 border-white/10 px-5 pb-5 pt-4 text-sm leading-relaxed text-zinc-300">
                {item.a}
              </div>
            </details>
          </AnimatedContent>
        ))}
      </div>
    </section>
  );
}
