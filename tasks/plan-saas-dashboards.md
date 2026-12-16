# Implementation Plan: SaaS Dashboard & Provisioning

Source spec: `tasks/SPEC-saas-dashboards.md`
Capability map: `tasks/capability-map.md`
Task list: `tasks/todo-saas-dashboards.md`

Catatan: `tasks/plan.md` dan `tasks/todo.md` (inisiatif UI/UX lama) sengaja tidak disentuh karena masih berisi checkbox unchecked.

## Overview

Bangun konsol USER dan konsol SUPERADMIN yang sengaja berbeda, plus bootstrap akun admin dan provisioning SEWA_BOT (nomor owner) berdampingan dengan JADIBOT (nomor user).

## Architecture Decisions

1. Dua route terpisah: `/dashboard` = USER, `/admin` = SUPERADMIN. Middleware sudah memblok USER; tidak dibuka kembali.
2. Role tidak pernah diterima dari klien — selalu dari session/DB.
3. Admin dibuat via `ADMIN_EMAIL`/`ADMIN_PASSWORD` di seed script, bcrypt, idempoten. Tidak ada secret di source.
4. SEWA_BOT = satu worker nominal owner (`tenantId: 'sewa-owner'`, nomor dari env), `GroupRental` mencatat group per subscription; tidak meminta pairing code ke user.
5. JADIBOT = worker per subscription dengan nomor user; pairing code dari SSE named events (sudah diperbaiki).
6. Tema admin dan user memakai token CSS berbeda dalam satu sistem desain, bukan library baru.

## Task List

### Phase 1: Identity & theme foundation
- [ ] T1: Seed akun SUPERADMIN dari env (packages/db/prisma/seed.js, .env.saas.example, test helper)
- [ ] T2: Token tema admin terpisah + shell komponen admin (globals.css, components/ui/index.jsx)

### Checkpoint 1
- [ ] Seed idempoten & tanpa secret; syntax OK; floor clean

### Phase 2: Provisioning
- [ ] T3: SEWA_BOT provisioning API — start worker nomor owner + GroupRental (api/instances/route.js, lib/env helper, test)
- [ ] T4: JADIBOT hardening — validasi nomor & status, kontrak SSE tetap (api/instances/route.js, dashboard)

### Checkpoint 2
- [ ] Kedua mode punya jalur berbeda; test parser & validator lulus

### Phase 3: Consoles
- [ ] T5: User dashboard — 5 area jelas, SEWA vs JADI tidak bercampur (dashboard/page.jsx, module css, api/dashboard)
- [ ] T6: Admin dashboard — 7 area fungsi + gaya command-center (admin/page.jsx, module css, api/admin/*)

### Checkpoint 3
- [ ] Build sukses, floor clean, browser smoke 390/1280, console bersih

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Worker owner-number bentrok dengan Jadibot user | High | tenantId terpisah `sewa-owner`; slot dihitung dari orchestrator |
| Admin password lewat env | High | hash bcrypt, tidak dicatat log, tidak di-commit |
| DB tidak tersedia lokal | Medium | verifikasi lewat unit test helper + syntax; apply migration di staging |
| Dashboard membesar | Medium | split komponen UI, CSS module, tidak menambah dependency |

## Open Questions

- Tidak ada (spec sudah disetujui).
