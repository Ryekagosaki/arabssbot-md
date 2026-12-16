# SaaS Dashboard & Provisioning Tasks

## Phase 1-3: Identity, Provisioning, Consoles
- [x] T1–T6 selesai (commit 26d5ef0)

## Phase 4: Auth flow lengkap (T7)
- [x] T7: Register → Login → role gate → redirect ✅
  - Verify: code review + nyata via session cookie (dashboard mengembalikan data user) ✅

## Phase 5: Provisioning end-to-end (T8)
- [x] T8: Verifikasi orchestrator ↔ web API contract + SSE pairing ✅
  - Verify: orchestrator /health+/slots 200; /api/instances JADIBOT mencapai prisma; SEWA_BOT contract via provisioning.test.mjs; instance-sse.test.mjs 8/8

## Phase 6: Empty/error state & a11y (T9)
- [x] T9: Empty state, error path, keyboard nav, focus ring ✅
  - Fix: globals.css `:where:focus-visible` → explicit selector list (spesifikasi lebih tinggi, mengalahkan `focus:outline-none`)
  - Verify: compiled CSS mengandung `a:focus-visible,button:focus-visible,...{outline:3px solid var(--electric)}` ✅
  - Empty states: dashboard ("Belum ada instance Jadibot", "Belum ada grup tersewa", "Belum ada transaksi"), admin (users/plans/rentals/transactions kosong) ✅

## Phase 7: Dokumentasi deploy (T10)
- [ ] T10: Env produksi, seed admin, migrasi, docker-compose prod
  - Acceptance: tasks menjawab cara bikin admin, jalankan migrasi, run compose; env daftar lengkap
  - Verify: file tasks/ ada, env daftar lengkap

## Final
- [ ] Ulang verifikasi semua (test, build, floor, runtime, CDP) → catat "stabil"
