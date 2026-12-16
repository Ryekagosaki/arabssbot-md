# SaaS Dashboard & Provisioning Tasks

## Phase 1: Identity & theme foundation
- [x] T1: Seed akun SUPERADMIN dari env
  - Acceptance: `ADMIN_EMAIL`/`ADMIN_PASSWORD` → user SUPERADMIN; idempoten; password bcrypt; tidak ada secret hardcoded; validasi email & panjang password ✅
  - Verify: `node --check`, unit test validator, `check-floor --scope packages/db --scope tasks` ✅
  - Files: `packages/db/prisma/seed.js`, `.env.saas.example`, `apps/web/tests/admin-seed.test.mjs`

## Phase 2: Provisioning
- [x] T2: Token tema admin terpisah + shell admin ✅
  - Acceptance: admin memakai variabel `--admin-*`; tampilan tidak identik dengan user; focus-visible & reduced-motion tetap ✅
  - Verify: build + CDP computed style (admin vs user berbeda) ✅
  - Files: `apps/web/src/app/globals.css`, `apps/web/src/components/ui/index.jsx`

- [x] T3: SEWA_BOT provisioning API ✅
  - Acceptance: subscription SEWA_BOT aktif + groupJid @g.us → worker owner-number jalan, GroupRental aktif, response tanpa pairing code; JADIBOT tidak terpengaruh ✅
  - Verify: unit test validator/helper + build ✅
  - Files: `apps/web/src/app/api/instances/route.js`, `apps/web/src/lib/provisioning.js`, `apps/web/tests/provisioning.test.mjs`

- [x] T4: JADIBOT hardening ✅
  - Acceptance: nomor user divalidasi, status PAIRING/CONNECTED konsisten, SSE contract tidak berubah ✅
  - Verify: test existing `instance-sse.test.mjs` + build ✅
  - Files: `apps/web/src/app/api/instances/route.js`, `apps/web/src/app/dashboard/page.jsx`

## Phase 3: Consoles
- [x] T5: User dashboard 5 area ✅
  - Acceptance: ringkasan, Sewa Bot (nomor owner, tanpa pairing), Jadibot pairing (nomor sendiri + SSE 8-digit), usage, transaksi tampil; tidak ada kontrol admin ✅
  - Verify: build + CDP DOM check + floor ✅
  - Files: `apps/web/src/app/dashboard/page.jsx`, `apps/web/src/app/dashboard/dashboard.module.css`, `apps/web/src/app/api/dashboard/route.js`

- [x] T6: Admin dashboard 7 area + gaya command-center ✅
  - Acceptance: KPI, users, plans, instances, rentals, transactions, slot/health; SUPERADMIN only; visual jelas berbeda ✅
  - Verify: build + CDP DOM check + floor ✅
  - Files: `apps/web/src/app/admin/page.jsx`, `apps/web/src/app/admin/admin.module.css`, `apps/web/src/app/api/admin/overview/route.js`

## Checkpoint 1
- [x] Seed idempoten, syntax OK, floor clean ✅

## Checkpoint 2
- [x] Kedua mode provisioning terpisah, 16 test lulus ✅

## Checkpoint 3
- [x] Build 17+ route, floor clean, browser smoke 390/1280, console bersih ✅
