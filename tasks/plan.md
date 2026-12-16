# Implementation Plan: ArabssBot Web UI/UX Upgrade

Source spec: permintaan user (fokus web, UI/UX saja, gaya neobrutalism + glassmorphism + 3D deep scrolling). Tidak mengubah security/backend/orchestrator.

## Overview
Upgrade tampilan dan pengalaman `apps/web` (Next.js 14 App Router + Tailwind) dari dark-glass generik menjadi sistem visual "brutal glass": struktur neobrutalist (border tebal, hard shadow, flat accent, tipografi berani) dipadukan glassmorphism terukur (panel transparan di atas backdrop berwarna) dan **3D deep scrolling** berbasis CSS perspective + scroll-driven animation/progressive enhancement. Fokus utama: landing (`/`), lalu konsistensi ke login, dashboard, commands, admin. Mengikuti docs Next.js 14 (global CSS di root layout, CSS Modules untuk scoped CSS, client component hanya untuk interaksi) dan temuan riset (NN/g, Figma, Chrome, MDN, MOTION/LAB).

Assumptions:
- Web adalah SaaS software (page type `software`): konten adalah product UI nyata (dashboard/pairing/command), bukan fotografi.
- 3D deep scrolling = lapisan kedalaman CSS + sticky chapter + transform/rotate/translate bergerak mengikuti scroll. Tidak menambah Three.js/WebGL dependency (biaya & risiko tinggi; riset menyarankan CSS/scroll-driven untuk efek ringan dan fallback).
- Perubahan UI/UX saja: tidak menyentuh logika auth/payment/orchestrator, tidak " memperbaiki" security yang disebut user untuk diabaikan (tetap dicatat sebagai non-goal, bukan diubah).

## Riset & Keputusan Desain
Sumber utama:
- NN/g Neobrutalism (2025-04-11): high contrast, thick lines, stark shadows, bold type. https://www.nngroup.com/articles/neobrutalism
- neobrutalism.com/docs: 5 trait — thick borders, hard shadows, loud color, square corners/heavy type, tactile press. https://neobrutalism.com/docs
- NN/g Glassmorphism (2024-06-05): opacity + background blur; terjemahan: contrast, blur lebih kuat pada background kompleks. https://www.nngroup.com/articles/glassmorphism
- Figma glassmorphism: 5 trait (translucent fill, backdrop blur, vivid backdrop, light stroke, soft shadow); reserved for secondary surfaces. https://www.figma.com/resource-library/glassmorphism
- Chrome scrollytelling: feature detection `@supports ((animation-timeline: scroll()) and (animation-range: 0% 100%))`, `prefers-reduced-motion`, animate `transform`/`opacity`, declaration order `animation-timeline` setelah shorthand. https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/scrollytelling
- MDN CSS scroll-driven animations & `scroll()`: scroll progress/view progress timeline. https://developer.mozilla.org/docs/Web/CSS/Guides/Scroll-driven_animations
- MDN `prefers-reduced-motion`: disable/reduce animasi via media query. https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion
- MOTION/LAB (2026-10-26): 3D scroll sites median Lighthouse mobile 68 vs 87.5 tanpa Three.js; pakai satu hero moment, fallback, cap pixel ratio, pause offscreen. https://motionlab.one/journal/build-a-3d-scroll-website-fast-on-phones
- Scrollytelling patterns: sticky figure + stepped text, staged reveal, parallax; pin+scrub mahal, perlu reduced-motion. https://scrollytelling.ai/scrollytelling-design-patterns
- Next.js 14 styling: global CSS hanya di root layout, CSS Modules untuk komponen, Tailwind untuk utilitas. https://nextjs.org/docs/14/app/building-your-application/styling

Keputusan:
- **Deal visual:** dark-void base + lime `#A3E635` + electric `#22D3EE` + hot `#F43F5E`; panel glass hanya di nav/hero/modal/card ringan, teks panjang tetap solid. Frontend skill melarang ungu — fidela pada 3 aksen existing.
- **Typography:** Space Grotesk (display/heading) + Inter (body) + JetBrains Mono (label/code), via Google Fonts di layout (self-host tidak dipaksa). Kalau font gagal load, sistem sans fallback.
- **Lapisan 3D:** satu fixed/sticky visual track di landing dengan `perspective`, `transform-style: preserve-3d`, `translateZ`, `rotateX/Y`, `scale`, `opacity`; dikunci ke scroll via CSS `animation-timeline: view()/scroll()`, dengan fallback JS IntersectionObserver + requestAnimationFrame ringan. Chapters: PAIR → LAUNCH → COMMAND → SCALE. Teks tetap HTML nyata, tidak di canvas.
- **State motion:** `prefers-reduced-motion: reduce` mematikan transform scroll & memakai layout statis; `prefers-reduced-transparency: reduce` mengganti glass ke solid; `@supports` gate untuk scroll-driven.
- **Micro-interaction:** tombol "step + press" (translate -2px saat hover, translate 0 saat active dengan hard shadow menyusut), link underline draw, card hover lift 2px, focus ring kontras dengan offset.
- **UI nyata sebagai bukti:** hero menampilkan mockup terminal pairing 8-digit + status worker; command explorer memakai data `/api/commands`; dashboard menampilkan data asli `/api/dashboard`.
- **Reject:** purple gradient, rounded-2xl semua, soft shadow berlapis, fade-in tiap section, scroll-jacking, canvas WebGL berat, invent review/angka.

## Architecture Decisions
1. Design tokens terpusat di `globals.css` + `tailwind.config.js`: warna, shadow brutal, radius (2–6px), font family, z-index, glass utility.
2. Komponen UI kecil dan dapat dipakai ulang: `BrutalButton`, `GlassPanel`, `StatusBadge`, `SectionHeader`, `TerminalWindow`, `MarqueeBand`, `DeepScrollStage`. Client component hanya untuk interaksi/observer.
3. Landing page disusun ulang sebagai satu "product story" per screen: hero → mode → 3D journey → command proof → plan CTA. Section 1–2 viewport tinggi, tidak ada heading tetangga yang mengintip.
4. Dashboard/login/commands/admin memakai sistem yang sama (panel, tombol, badge, tabel seperti kartu) tanpa mengubah handler data.
5. Tidak menambah library animasi; `requestAnimationFrame` + IntersectionObserver + CSS scroll-driven sudah cukup.

## Task List

### Phase 1: Foundation (design system)
- [ ] Task 1: Tokens + global style + font
  - Files: `apps/web/src/app/globals.css`, `apps/web/src/app/layout.jsx`, `apps/web/tailwind.config.js`
  - Acceptance: token warna/font/shadow aktif; glass & brutal utilities tersedia; reduced-motion & reduced-transparency fallback ada; metadata share diperbarui.
  - Verification: `npm run build` di `apps/web` (setelah dependency tersedia), inspeksi CSS.
- [ ] Task 2: Shared UI primitives
  - Files: `apps/web/src/components/ui/*`, `apps/web/src/components/DeepScrollStage.jsx` + module CSS
  - Acceptance: tombol memiliki default/hover/active/focus/disabled/loading; panel glass fallback solid; badge status; terminal/card; stage 3D memiliki fallback.
  - Verification: render component di halaman landing/dashboard; cek tidak ada console error saat dev server.

### Phase 2: Landing page (3D deep scrolling)
- [ ] Task 3: Rebuild `/` sebagai brutal-glass product story
  - Files: `apps/web/src/app/page.jsx`, `apps/web/src/app/page.module.css`
  - Acceptance: hero penuh first screen; CTA "Klaim Trial 24 Jam" + sekunder "Jelajah Command"; mockup pairing nyata; 4 chapter scroll (PAIR, LAUNCH, COMMAND, SCALE); CTA akhir; footer satu baris.
  - Verification: cek visual 1440/1024/768/390; scrollTrace bekerja maju/mundur; reduced-motion menampilkan semua konten statis.
- [ ] Task 4: Integrate command proof + plan strip data-driven
  - Files: `apps/web/src/app/page.jsx`, possibly `apps/web/src/app/api/commands/route.js` only if read shape needs adjustment (no security change)
  - Acceptance: command count/kategori berasal dari `/api/commands` bila tersedia, fallback deterministik bila API gagal; CTA menuju `/commands` dan `/login` berfungsi.
  - Verification: klik link navigasi, cek data fetch sukses/gagal tidak blank.

### Checkpoint: Landing
- [ ] Build sukses; halaman render di 4 widths; hero tidak overflow; semua CTA menuju URL nyata.

### Phase 3: App screens consistency
- [ ] Task 5: Login UX + register/trial states
  - Files: `apps/web/src/app/login/page.jsx`, `apps/web/src/app/login/login.module.css`
  - Acceptance: mode tab jelas; error/loading/disabled states; layout dua kolom di desktop (copy value + form), satu kolom mobile; focus ring terlihat.
  - Verification: submit flow tidak berubah, hanya state UI; cek 390px.
- [ ] Task 6: Dashboard UX polish
  - Files: `apps/web/src/app/dashboard/page.jsx`, `apps/web/src/app/dashboard/dashboard.module.css`
  - Acceptance: header status ringkas; form Jadibot lebih scan-able; instance list + plan grid + transaksi punya empty/loading/error state; SSE log tract; tombol stop konfirmasi visual (tanpa mengubah endpoint).
  - Verification: build; cek state saat fetch gagal; cek 390px.
- [ ] Task 7: Commands explorer UX
  - Files: `apps/web/src/app/commands/page.jsx`, `apps/web/src/app/commands/commands.module.css`
  - Acceptance: search + filter kategori; empty state; keyboard-friendly;daftar command monospaced rapi di mobile.
  - Verification: cari "sticker"/"ytmp3"; filter kategori; 390px.
- [ ] Task 8: Admin panel UX polish
  - Files: `apps/web/src/app/admin/page.jsx`, `apps/web/src/app/admin/admin.module.css`
  - Acceptance: stat cards, form paket, daftar worker konsisten dengan sistem; destructive action punya confirmation UI lokal.
  - Verification: build; cek 390px.

### Checkpoint: Complete web UI
- [ ] Seluruh halaman memakai satu sistem (button/card/badge/typography).
- [ ] `npm run build` sukses (atau blocker dependency dicatat eksplisit).
- [ ] Tidak ada perubahan pada file selain `apps/web` + `tasks/`.

## Risks and Mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Dependency `apps/web/node_modules` belum ada; `npx next` menarik Next 16 (build error). | Medium | Gunakan `npm install` di `apps/web` bila diizinkan environment, atau verifikasi via static + dev server bila tidak. Jangan install Next 16. |
| Scroll-driven CSS belum didukung semua browser. | Low | Feature detection `@supports`; fallback IntersectionObserver; konten tetap visible. |
| Glassmorphism menurunkan kontras. | Medium | Glass hanya untuk panel ringan/secondary; fill opacity cukup; text di atas solid; `prefers-reduced-transparency`. |
| 3D scroll membuat mual / berat di HP. | High | Transform kecil, chapter pendek, reduced-motion, tanpa WebGL, pause saat offscreen. |
| Perubahan user lokal di `apps/web` belum commit. | Medium | Jangan overwrite blok logika; edit hanya UI layer; pertahankan perubahan existing; commit bukan bagian tugas ini. |

## Open Questions
- Tidak ada blokir: user meminta planning + riset mendalam, fokus UI/UX, security diabaikan untuk sementara. Default: lanjut implementasi setelah plan ini disetujui.
- Jika user ingin efek WebGL/Three.js "betulan", itu scope terpisah (dependency + asset + performance budget).

## Catatan Eksekusi
- Plan ini dibuat dalam mode planning (read-only): belum ada file UI yang diubah.
- Riset dilakukan dengan `parallel-search` web_search/web_fetch (session id `arabsbot-ui-research-20261216a1b2c3d4`) dan skill `design-taste-frontend`, `frontend-ui-engineering`, `planning-and-task-breakdown`.
