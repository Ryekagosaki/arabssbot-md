# Design Contract — Landing (revisi 2)

## Kind & deal
- **Kind:** software (SaaS WhatsApp bot). `<html data-type="software">`, `site-kind=software`.
- **Deal:** warna klien existing — void `#09090B`, lime `#A3E635`, electric `#22D3EE`; radius 0 (square); border 2–3px; hard shadow tanpa blur; satu **efek** = CSS 3D tunnel di big scene (tech only). Tanpa ungu, tanpa gradient ungu, tanpa WebGL.
- **Pairing hero:** product UI nyata (terminal pairing + status command), bukan ilustrasi generik.
- **Moments:** (1) big scene 3D scroll 4 chapter, (2) close type-led dengan angka command nyata.
- **Satu aksi utama:** `Mulai trial 24 jam` → `/login`. Sekunder: `Lihat command` → `/commands`.

## Copy sheet (final)
- Voice: langsung, operasional, bahasa Indonesia, kalimat pendek, tanpa kata sifat promosi. Tidak ada testimoni, harga, klaim waktu, atau angka yang tidak bisa dibuktikan.
- Hard fact: `499 command`, diukur dari `/api/commands` pada 2026-12-16.
- H1: `Bot WhatsApp untuk grup kamu. 499 command, pairing 8 digit.`
- Lead hero: `Jalankan bot pakai nomor sendiri atau sewa bot server. Status worker, langganan, dan transaksi tetap di satu dashboard.`
- Aksi: primer `Mulai trial 24 jam` → `/login`; sekunder `Buka command` → `/commands`.
- Command: `Command yang terpasang` + `499 command dari 10 kategori. Pilih kategori untuk melihat namanya.`
- Close: angka `499`, lalu `Satu tempat untuk bot, langganan, dan transaksi.`
- Dilarang di copy: powerful/super/mudah/cepat/instan, marquee, checklist ✓, badge LIVE/AUTO-ACTIVE, klaim `5 menit`.

## Screens (1440×900)
1. **Hero** — satu layar penuh. H1 menyebut kategori + pembeli: "Bot WhatsApp untuk grup kamu. 499 command, pairing 8 digit." Satu hard fact. Dua aksi. Terminal pairing. Entrance sekali saat load (`data-enter`).
2. **Big scene** — 3–4 layar. Sticky 3D tunnel: 4 plane pada kedalaman berbeda, kamera bergerak continuous mengikuti scroll via progress damped (`lerp ≈ 0.09`), tilt mengikuti kecepatan scroll. Teks chapter tetap HTML nyata di sisi kanan, solid, tidak fade-in.
3. **Command UI** — satu layar. Potongan UI asli dari `/api/commands`: jumlah, kategori, contoh command. Bukan kartu fitur dengan checklist.
4. **Close** — satu layar. Type moment angka nyata + CTA. Footer satu baris.

## Reject (AI slop)
- Marquee berulang, kartu fitur seragam dengan bullet check ✓, badge "LIVE"/"super"/"powerful", klaim waktu tak diverifikasi ("5 menit"), caption di bawah visual, ikon emoji dekoratif, fade-in tiap section, rounded-2xl seragam, soft shadow berlapis.
- Teks di atas visual 3D: selalu panel solid, kontras tinggi.
- Scroll-jacking; motion hanya `transform`/`opacity`; `prefers-reduced-motion` mematikan kamera dan menampilkan chapter statis.

## Motion contract
- `scroll` listener → target progress; rAF loop dengan damping → `--depth`, `--tilt`. Chapter aktif = kartu terakhir yang melewati reading line 55% viewport, bukan `floor(depth * 4)`.
- Loop berhenti saat nilai sudah konvergen dan saat scene keluar viewport (IntersectionObserver). Scroll listener tetap pasif; tidak ada scroll-jacking.
- Plane: `translate3d(x,y,z)` + `rotateY` konstan; kamera: `translateZ(calc(var(--depth) * var(--travel)))` dengan `--travel: 900px`, plus `rotateY(calc(var(--tilt) * -5deg))`. Depth di-clamp 0–1 agar kamera tidak drift ke ruang kosong.
- Teks chapter tetap HTML nyata di atas scene; layer 3D hanya dekorasi/atmosfer, bukan satu-satunya tempat informasi.
- Transisi hover: tombol step/press, link underline draw, card linked lift 2px. Tidak ada tilt hover.
- Hero entrance: `enter-up` 560ms once, stagger 80ms; reduced-motion → diam.

## Sumber riset (dibaca 2026-12-16)
3D deep scrolling:
- https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations/Timelines — timeline scroll/view; `animation-timeline: none` untuk reduced motion.
- https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/perspective , https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/transform-function/translateZ — dasar CSS 3D yang dipakai (tanpa WebGL).
- https://zhuoqidev.com/en/design/scroll-3d-story — sticky pin, reading line, scroll coalesced ke rAF, kamera hanya 2 bilangan + interpolasi eksponensial, render saat bergerak saja, reduced-motion snap.
- https://rkingbon.com/journal/building-this-portfolio — satu angka "journey" untuk seluruh scene, teks tetap HTML, `position: sticky` lebih halus daripada JS pinning, `backdrop-filter` di atas WebGL blank di beberapa browser → panel solid.
- https://www.polyflow.agency/work/polyflow-agency — corridor 4 state, tiga layer (spatial/text/interface), kamera weighted/eased.
- https://tympanus.net/codrops/2026/03/09/building-a-scroll-reactive-3d-gallery-with-three-js-velocity-and-mood-based-backgrounds — plane bertumpuk di Z negatif, smoothing, bounds, micro-motion dari kecepatan scroll.

Neobrutalism + glassmorphism:
- https://www.nngroup.com/articles/neobrutalism — high contrast, thick border, hard shadow solid, bold type + whitespace, feedback interaksi jelas.
- https://alexmayhew.dev/blog/neo-brutalism-developer-guide — `4px 4px 0`, border 3–4px, radius 0, headline mono/body sans, paleta 3–4 warna, focus ring, noise halus, reduced motion.
- https://www.nngroup.com/articles/glassmorphism , https://www.figma.com/resource-library/glassmorphism , https://web.dev/articles/backdrop-filter — opacity + blur, WCAG 4.5:1 / 3:1, uji pada latar paling ramai, glass hanya untuk surface sekunder, solid fallback untuk `prefers-reduced-transparency` & browser lama, blur mahal di GPU.
- https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter — Baseline 2024; butuh latar transparan; fallback `@supports`.

## Verifikasi
- `npm run build`, `node scripts/check-floor.mjs`, `node scripts/check-web-runtime.mjs`, `node scripts/check-visual.mjs`.
- CDP: 0 overflow 1440/1024/768/390/320; `--depth` berubah terus saat scroll (bukan diskrit); reduced-motion camera hidden; 0 console error.
- Copy dibaca keras: tidak ada slop word / klaim palsu.
- Slop scan (grep `powerful|super|mudah|cepat|instan|marquee|LIVE|AUTO-ACTIVE|5 menit|✓`): 0 match di `page.jsx`, `globals.css`, `DeepScrollStage.jsx`, `DeepScrollStage.module.css`, `CommandProof.jsx`, `ui/index.jsx`.

## Konsistensi kontrak ↔ kode (terverifikasi)
- `--brutal-radius: 0px` → radius 0 ✓
- `--travel: 900px` → travel 900px ✓
- `499 command / 10 kategori` dari `/api/commands` ✓
- Border 2–3px (plane `border: 2px`, stepCard `border: 2px` + accent left 6px) ✓
- Tanpa ungu/gradient ungu ✓ | Tanpa WebGL (CSS 3D saja) ✓ | Tanpa marquee ✓ | Tanpa fade-in per section ✓
- Chapter aktif dari reading line 55% (`innerHeight * 0.55`) ✓
