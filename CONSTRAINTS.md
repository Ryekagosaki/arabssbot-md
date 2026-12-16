# Constraints — ArabssBot Web UI/UX

Last reviewed: 2026-12-16. Berlaku untuk seluruh sesi dan agen di repo ini.

## Scope (Fase Baru: Integrasi Backend, Orchestrator & Bot Engine)

- Diizinkan berubah: `apps/web/**`, `src/**`, `apps/orchestrator/**`, `packages/**`, `tasks/**`, file aturan (`CONSTRAINTS.md`, `AGENTS.md`, `.gitignore`).
- Perbaikan security (P0) di `src/**` diizinkan pada fase ini.
- Perubahan user yang sudah ada (belum commit) di `apps/web` adalah milik user. Jangan menimpa blok logika/auth/data. Edit hanya lapisan yang ditugaskan. Kalau ragu, berhenti dan tanya.

## Floor — selalu berlaku, tanpa tools tambahan

- Tidak ada suppression baru: `@ts-ignore`, `@ts-nocheck`, `eslint-disable`, `biome-ignore`, `nosemgrep`, `gitleaks:allow`, `/* eslint */`.
- Tidak ada `catch {}` kosong, stub, atau `throw new Error('Not implemented')`.
- Tidak ada test yang di-skip atau dihapus untuk membuat build hijau.
- Tidak ada kredensial/secret di source (hygiene dasar, bukan audit security).
- File ini tidak pernah dilemahkan untuk membuat perubahan lolos.
- Tidak ada git destruktif: `reset --hard`, `checkout --`, `clean -fd`, `push -f`, `rebase` pada working tree user.
- Tidak ada angka, review, testimoni, atau screenshot palsu. Semua bukti berasal dari perintah yang benar-benar dijalankan.
- Tidak ada purple/slop: gradient ungu, rounded-2xl seragam, soft shadow berlapis, fade-in setiap section, scroll-jacking, WebGL/Three.js tanpa persetujuan.
- Setiap langkah harus mengakhiri sistem dalam kondisi bisa di-build. Merah = berhenti, perbaiki, jalankan ulang. Lanjut ke langkah berikutnya hanya setelah hijau.
- Maksimal ~100 baris per increment sebelum verifikasi. Tidak ada "secret refactor" di sela UI.

## Enforced with numbers

| Dimension | Rule | Checked by | Runs at |
|---|---|---|---|
| Build | 0 error kompilasi; `npm run build` keluar 0 | `cd apps/web && npm run build` | setiap increment |
| Runtime HTTP | `/`, `/login`, `/commands` → HTTP 200; rute terproteksi → 401/redirect, bukan 500 | `node scripts/check-web-runtime.mjs` | setiap increment |
| Floor diff | 0 violation pada file yang disentuh | `node scripts/check-floor.mjs` | setiap increment |
| Motion fallback | `prefers-reduced-motion`, `prefers-reduced-transparency`, dan `@supports` gate harus ada di CSS | `node scripts/check-floor.mjs` | setiap increment |
| Responsive | 0 horizontal overflow pada 390 / 768 / 1024 / 1440 px | inspeksi browser + `documentElement.scrollWidth <= clientWidth` | checkpoint landing & final |
| Accessibility | 0 violation critical/serious (axe bila tersedia; bila tidak, keyboard/fokus/kontras manual) | `axe` / checklist manual | checkpoint landing & final |
| Focus | 100% elemen interaktif punya focus ring terlihat; tab order logis | inspeksi keyboard | checkpoint |

Angka di atas bukan aspirasi: tiap baris punya perintah yang bisa dijalankan hari ini. Khusus responsive/a11y, bila browser tidak tersedia, nyatakan "tidak terverifikasi" — jangan ditandai lulus.

## Measured, not yet enforced (ratchet)

| Metric | Today | Direction |
|---|---|---|
| Web dependency state | belum terpasang | harus `npm run build` lolos sebelum UI disentuh |
| Bundle size | belum diukur | catat setelah build pertama, tidak boleh tumbuh tanpa alasan |
| LCP / CLS | belum diukur | butuh server + browser; catat saat checkpoint |

## Exceptions

Tidak ada. Penambahan baris exception wajib punya owner, alasan, dan tanggal kedaluwarsa maksimal 90 hari.

## Aturan eksekusi (ketat)

1. **Recon dulu.** Baca file yang akan diubah. Jangan menebak API, path, atau struktur data.
2. **Satu slice.** Implementasi → verifikasi → review diff → lanjut. Tidak boleh menumpuk 2 phase.
3. **Stop-on-red.** Kalau build/curl/gagal, perbaiki di slice yang sama. Jangan lanjut dan jangan menyembunyikan error.
4. **Checkpoint.** Setelah landing selesai, berhenti untuk review user sebelum menyentuh login/dashboard/commands/admin.
5. **Scope discipline.** Tanpa refactor file lain, tanpa menghapus komentar yang tidak dipahami, tanpa perbaikan security.
6. **Runtime > compile.** Build hijau saja tidak cukup; halaman harus benar-benar merespons dan dirender.
7. **Bukti atau tidak diklaim.** Setiap klaim "berhasil" harus disertai command + output nyata.
8. **Review sebagai orang lain.** Cek edge case, empty state, error path, kontras, dan keyboard sebelum centang task.
9. **Rollback jelas.** Sebelum mengubah file, simpan salinan baseline di `/tmp/opencode/` bila perubahannya lebih dari 20 baris.

## Verifikasi cepat

```bash
cd /home/Puki/arabsBot
node scripts/check-floor.mjs
cd apps/web && npm run build
cd /home/Puki/arabsBot && node scripts/check-web-runtime.mjs
```
