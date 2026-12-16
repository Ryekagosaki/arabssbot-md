# Spec: SaaS Dashboard & Provisioning — V1

Status: proposed. Perlu approval sebelum Phase 2 (plan) dan implementasi.

## Objective

ArabssBot adalah SaaS sewa bot WhatsApp. Dua peran dengan pengalaman yang sengaja dibuat jauh berbeda:

- **USER (pelanggan)**: kelola langganan, sewa bot (nomor milik owner), pairing Jadibot (nomor sendiri), lihat usage & transaksi, checkout.
- **SUPERADMIN (operator)**: konsol terpisah untuk mengawasi seluruh tenant — KPI, user, paket, worker, rental, transaksi, slot VPS, health, force-stop.

Masalah yang diatasi: SEWA_BOT dibayar tapi belum membuat worker bot; tidak ada akun admin yang bisa dibuat; tampilan admin dan user masih mirip; alur pairing & sewa bercampur.

## Assumptions

1. Next.js 14 App Router, JSX (tanpa TypeScript), Tailwind + CSS module.
2. PostgreSQL via Prisma; enum `UserRole = USER | SUPERADMIN` tidak diubah.
3. Session next-auth JWT; `role` diambil dari DB, bukan dari input klien.
4. Admin dibuat dari env `ADMIN_EMAIL` / `ADMIN_PASSWORD` lewat seed script — **tidak ada kredensial hardcoded**.
5. SEWA_BOT memakai **satu worker bersama** dengan nomor owner (`PAIRING_NUMBER` / `OWNER_NUMBER` dari env), `workerId: 'default'`; banyak `GroupRental` menempel ke worker itu.
6. JADIBOT tetap pairing nomor pelanggan lewat dashboard; kode 8-digit dari SSE orchestrator.
7. Arah visual: admin = command-center gelap padat (terminal/amber), user = neobrutalist-glass yang sudah ada. Ini yang dimaksud "super super berbeda".

## Tech Stack

Next.js 14.2.18, React 18, next-auth 4, Prisma 5.22, Tailwind 3.4, lucide-react, Node `node:test` (tanpa dependency test baru).

## Commands

```
cd apps/web && npm run dev          # dev :3000
cd apps/web && npm test             # node --test tests/*.test.mjs
cd apps/web && npm run build        # build produksi
node scripts/check-floor.mjs --scope apps/web --scope apps/orchestrator --scope packages/db --scope tasks
```

## Project Structure

```
apps/web/src/app/admin/          → konsol SUPERADMIN (route terpisah)
apps/web/src/app/dashboard/      → konsol USER
apps/web/src/app/api/admin/*     → endpoint SUPERADMIN-only
apps/web/src/app/api/instances/  → provisioning
apps/web/src/components/ui/      → primitive bersama
apps/web/tests/                  → unit test parser/helper
packages/db/prisma/seed.js       → seed plan + akun admin dari env
tasks/                           → spec, capability map, algoritma
```

## Code Style

- Komponen kecil, props eksplisit, tanpa `any`.
- Semua aksi melewati API route; UI tidak menulis DB langsung.
- Error boundary: `try/catch` dengan pesan actionable, tidak `catch {}` kosong.
- Design token via CSS variables; tidak ada hardcode warna baru di komponen.

```jsx
// Contoh pola yang dipakai
const actions = parseInstanceEvent(eventName, ev.data);
for (const action of actions) {
  if (action.type === 'pairing') setPairingCode(action.code);
  if (action.type === 'terminal') loadDashboard();
}
```

## Testing Strategy

- `node:test` untuk parser SSE, helper provisioning, validator input.
- Build + floor check tiap slice.
- Browser smoke via CDP: `/admin` dan `/dashboard` tidak boleh saling tampil; viewport 390 & 1280 tanpa overflow; konsol bersih.
- Alur berbayar (Tripay) tidak bisa di-test lokal tanpa kredensial → verifikasi lewat mock signature di unit test, bukan transaksi nyata.

## Boundaries

- **Always:** gate `SUPERADMIN` di middleware + API; hash password bcrypt; validasi input di boundary; jalankan test & build sebelum selesai.
- **Ask first:** perubahan schema Prisma, dependency baru, env produksi, perubahan alur pembayaran.
- **Never:** kredensial di source, `catch {}` kosong, suppression baru, hapus test untuk hijau, menimpa blok auth/user yang sudah ada.

## Success Criteria (V1)

1. Ada seed admin: `ADMIN_EMAIL` + `ADMIN_PASSWORD` → user `SUPERADMIN` dibuat/di-upgrade, password di-hash, bisa login, tidak bisa diakses USER.
2. `/admin` hanya SUPERADMIN; USER dialihkan `/dashboard`. `/dashboard` untuk USER tidak menampilkan kontrol operator (force-stop, kelola plan, daftar semua user).
3. Admin dashboard punya minimal 7 area fungsi: KPI, users, plans, instances, rentals, transactions, slot/health — dengan gaya visual berbeda dari dashboard user (theme, layout, navigasi).
4. User dashboard punya 5 area:function yang jelas: ringkasan langganan, Sewa Bot (group JID + status rental), Jadibot (input nomor + pairing code SSE), usage hari ini, riwayat transaksi + checkout.
5. SEWA_BOT setelah PAID: `GroupRental` aktif dan worker owner-number berjalan; user melihat status "menyewa dari nomor owner", **tanpa** input pairing code.
6. JADIBOT setelah PAID: user bisa start instance dengan nomor sendiri, pairing code muncul dari SSE, status berubah CONNECTED tanpa refresh manual.
7. Semua test lulus, build 17+ route sukses, floor clean, browser smoke 390/1280 tanpa overflow & console error.

## Out of Scope (Deferred)

- Notifikasi WhatsApp/email untuk pairing & pembayaran — butuh kredensial baru.
- Multi-worker SEWA_BOT (satu worker per tenant) — V2; V1 pakai worker bersama.
- Refund, invoice PDF, dashboard analitik grafik — V2.
- Audit keamanan penuh — constraint lama masih nonaktif kecuali user aktifkan.

## Open Questions (butuh jawaban sebelum lanjut)

1. Setuju admin dibuat via env `ADMIN_EMAIL`/`ADMIN_PASSWORD` + seed script? (Rekomendasi: ya.)
2. Setuju SEWA_BOT pakai satu worker nomor owner dengan `workerId: 'default'`? (Rekomendasi: ya.)
3. Setuju arah visual: admin command-center gelap, user neobrutalist-glass? (Rekomendasi: ya.)
4. "Beberapa yang masih kurang dan belum lengkap" — apakah ini daftar gap dari recon di atas (SEWA_BOT provisioning, admin bootstrap, pemisahan dashboard), atau ada yang lain yang belum saya sebut?
