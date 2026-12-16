# SaaS Dashboard & Provisioning Tasks — SELESAI

## Commit
- `26d5ef0` feat(saas): pisahkan konsol user & admin, provisioning sewa bot, seed superadmin (27 file)
- `1bc7013` fix(a11y): focus-visible ring terlihat; tambah deploy guide SaaS (3 file)
- `55557db` fix(security): Sprint 1 P0 fixes di apps/web/ (orchestrator secret, auth secret, tripay webhook idempotent)
- `bf6cb42` fix(security): Sprint 1 P0 sisa (src/ + deploy/) — calc RCE, code2vid vm, orchestrator default secret, trial startsAt

## Semua Phase Selesai ✅

| Phase | Task | Status |
|-------|------|--------|
| 1 | T1: Seed SUPERADMIN dari env | ✅ |
| 1 | T2: Token tema admin + shell admin | ✅ |
| 2 | T3: SEWA_BOT provisioning API | ✅ |
| 2 | T4: JADIBOT hardening | ✅ |
| 3 | T5: User dashboard 5 area | ✅ |
| 3 | T6: Admin dashboard 7 area command-center | ✅ |
| 4 | T7: Auth flow register → login → role gate → redirect | ✅ |
| 5 | T8: Provisioning end-to-end (orchestrator ↔ web API + SSE) | ✅ |
| 6 | T9: Empty/error state & a11y (focus-visible fix) | ✅ |
| 7 | T10: Dokumentasi deploy (deploy-saas.md) | ✅ |
| Sprint 1 P0 | P0-1: Calc RCE → safeEvalMath parser | ✅ |
| Sprint 1 P0 | P0-2: code2vid vm sandbox hardening | ✅ |
| Sprint 1 P0 | P0-3: Orchestrator default secret dihapus | ✅ |
| Sprint 1 P0 | P0-4: Web orchestrator default secret dihapus | ✅ |
| Sprint 1 P0 | P0-5: NEXTAUTH_SECRET wajib di-set | ✅ |
| Sprint 1 P0 | P0-6/7/8: Webhook Tripay idempotent, no gatewayRef overwrite | ✅ |
| Sprint 1 P0 | P0-9: Trial startsAt dihapus (pakai expiredAt) | ✅ |
| Fase 3 | T11: Isolasi Session & Pairing per Tenant (src/config.js, src/index.js) | ✅ |
| Fase 3 | T12: Deteksi Pairing Code & Status SSE + stderr ERROR (apps/orchestrator/server.js) | ✅ |
| Fase 3 | T13: Sinkronisasi BotInstance DB (orchestrator ↔ web /api/internal/instances/[id]/status) | ✅ |
| Fase 3 | P0-2b: Kunci `.evaljs` untuk tenant di src/lib/tenant-guard.js | ✅ |
| Fase 3 | T14: Authorize GroupRental + UsageCounter kuota harian (tenant/authorize + tenant-guard + registry) | ✅ |
| Fase 3 | T15: Sinkronisasi docker-compose.prod.yml + .env.saas.example + cleanup deploy/ | ✅ |
| Fase 5 | T16: Cron Sync Status Expired (POST /api/internal/cron/expire) + pemanggilan tiap 15 menit di orchestrator | ✅ |
| Fase 5 | T17: Endpoint POST /notify orchestrator + stdin REMINDER worker default + src/index.js pengingat WA | ✅ |
| Fase 5 | T18: Notifikasi pengingat perpanjangan H-3 & H-1 dengan dedup TTL 4 hari | ✅ |
| Fase 5 | T19: Admin Overview metrik (revenue hari ini, subs by type, usage harian) + tombol Perpanjang (+7/+30) & Force Stop | ✅ |
| Fase 5 | T20: Script pre-deploy check-prod-env.mjs | ✅ |
| Fase 6 | T21: Dashboard self-service kuota (AI vs Download vs limit paket) + riwayat transaksi 10 & tombol Lanjutkan Bayar | ✅ |
| Fase 6 | T22: Unit test Tripay webhook signature & idempotency (apps/web/tests/tripay-webhook.test.mjs) | ✅ |
| Fase 6 | T23: Unit test tenant-guard (checkTenantCommandPolicy SUPERADMIN_ONLY blokir, categorizeCommand) (apps/web/tests/tenant-guard.test.mjs) | ✅ |
| Fase 6 | T24: CI workflow — floor guard + web test & build dengan dummy env | ✅ |
| Fase 8 | T25: Endpoint POST /api/trial — aktivasi paket gratis 1x per user (priceIdr === 0), rate limiter, prisma.$transaction, BotInstance STOPPED atau GroupRental ACTIVE | ✅ |
| Fase 8 | T26: Endpoint PATCH /api/rentals/[id] — ubah Group JID, validasi kepemilikan + @g.us, cek duplikasi workerId_groupJid | ✅ |
| Fase 8 | T27: Sinkronisasi config bot (botName, prefix, apiKeys) ke worker JADIBOT — instances PATCH route, orchestrator spawnTenantWorker env injection, src/config.js fallback | ✅ |
| Fase 8 | T28: UI dashboard — tombol Aktifkan Trial Gratis, form ubah Group JID rental, form edit Nama Bot/Prefix instance dengan restart | ✅ |
| Fase 8 | T29: Unit test trial & rental JID (apps/web/tests/trial-rental.test.mjs) | ✅ |

## Verifikasi Terakhir (Fase 1–8)
- `npm run check` (root): 46 file, 0 duplikat ✅
- `npm test` (root): 10 modul valid ✅
- `npm test` (apps/web): 34/34 pass, 0 fail ✅
- `npm run build` (apps/web): exit 0 ✅
- `node scripts/check-floor.mjs`: clean, 0 violation ✅
- `node scripts/check-web-runtime.mjs`: 6/6 OK ✅
- `docker compose -f docker-compose.prod.yml config`: Docker tidak tersedia di environment ini (sintaks YAML divalidasi manual) ⚠️

## Langkah Deploy Siap-Pakai (VPS/Produksi)

```bash
# 1. Clone repo dan masuk ke direktori
git clone https://github.com/Ryekagosaki/arabssbot-md.git
cd arabssbot-md

# 2. Salin env produksi dan isi nilai sebenarnya (JANGAN commit .env)
cp .env.saas.example .env
# Edit .env: isi ORCHESTRATOR_SECRET, ENCRYPTION_KEY, PAIRING_NUMBER, OWNER_NUMBER, TRIPAY_*, CLOUDFLARE_TUNNEL_TOKEN, dll.

# 3. Jalankan migrasi dan seed paket (manual, tanpa Docker)
cd packages/db
DATABASE_URL='postgresql://user:pass@host:5432/db' \
  npx prisma migrate deploy --schema=./prisma/schema.prisma
DATABASE_URL='postgresql://user:pass@host:5432/db' \
  node prisma/seed.js

# 4. Seed akun SUPERADMIN (via web)
cd ../apps/web
ADMIN_EMAIL="admin@domain-kamu" \
ADMIN_PASSWORD="password_minimal_12_karakter" \
DATABASE_URL='postgresql://user:pass@host:5432/db' \
npm run seed:admin

# 5. Build dan jalankan web + orchestrator
cd /home/Puki/arabsBot
# Via Docker Compose (disarankan produksi):
docker compose -f docker-compose.prod.yml up -d

# 6. Verifikasi setelah deploy
curl https://domain/api/health          # {"status":"ok",...}
curl https://domain:4001/health         # {"ok":true,...}
curl -H "x-internal-secret: $ORCHESTRATOR_SECRET" https://domain:4001/slots
curl -I https://domain/                 # 200
curl -I https://domain/login            # 200
curl -I https://domain/dashboard        # 307 (redirect login jika belum session)
```

## Catatan
- Belum push ke origin (Ryekagosaki/arabssbot-md) — menunggu konfirmasi.
- Migrasi belum diapply ke Postgres sungguhan. Diverifikasi via prisma migrate diff + validate. Jalankan prisma migrate deploy di staging sebelum produksi.
- Env produksi wajib: lihat tasks/deploy-saas.md.
- File pre-existing dari sesi UI/UX user (dashboard.module.css, login.module.css, middleware.js, instance-access.js, dll.) sengaja tidak di-commit — milik user, belum disentuh.

## Siap Push?
Semua P0 fix selesai dan diverifikasi. Push ke origin https://github.com/Ryekagosaki/arabssbot-md.git belum dilakukan.