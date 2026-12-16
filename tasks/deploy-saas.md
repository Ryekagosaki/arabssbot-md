# Deploy Guide — ArabssBot Web SaaS (Next.js + Orchestrator + PostgreSQL)

Cara menjalankan web dashboard, orchestrator, dan database di produksi.

## 1. Environment Variable yang Wajib

Setiap service (postgres, migrate, web, orchestrator) butuh `DATABASE_URL` yang **sama persis**:

| Variabel | Contoh | Keterangan |
|----------|--------|------------|
| `DATABASE_URL` | `postgresql://arabsbot:arabsbot_secret@127.0.0.1:5432/arabsbot_saas` | Koneksi Postgres (wajib semua service) |
| `NEXTAUTH_SECRET` | `generate 64 char hex` | Session signing (web) |
| `NEXTAUTH_URL` | `https://arabkoding.my.id` | Base URL (web) |
| `ORCHESTRATOR_SECRET` | `rahasia-orchestrator` | Auth antara web ↔ orchestrator |
| `ENCRYPTION_KEY` | `kunci-32-karakter-minimal` | Enkripsi config instance (web) |
| `PAIRING_NUMBER` / `OWNER_NUMBER` | `6281234567890` | Nomor bot owner untuk Sewa Bot (web) |
| `TRIPAY_MERCHANT_CODE` | `Txxxxx` | Pembayaran Tripay (web) |
| `TRIPAY_API_KEY` | `xxxx` | API key Tripay (web) |
| `TRIPAY_PRIVATE_KEY` | `xxxx` | Private key signature Tripay (web) |
| `CLOUDFLARE_TUNNEL_TOKEN` | `eyJ...` | Tunnel ke produksi (web) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | `...` | OAuth Google (opsional, web) |
| `ORCHESTRATOR_PORT` | `4001` | Port orchestrator |
| `INTERNAL_API_SECRET` | `...` | Digunakan orchestrator (fallback ke ORCHESTRATOR_SECRET) |
| `MAX_JADIBOT_SLOTS` | `20` | Maksimal worker aktif (orchestrator) |

Jangan commit file `.env` yang berisi nilai sebenarnya. Gunakan `.env.saas.example` sebagai template.

## 2. Database — Migrasi Awal

Schema Prisma di `packages/db/prisma/schema.prisma`. Migrasi awal tersedia di:

```
packages/db/prisma/migrations/20261216000000_init/migration.sql
packages/db/prisma/migrations/migration_lock.toml
```

### Via Docker Compose (disarankan)

Service `migrate` otomatis menjalankan `prisma migrate deploy` setelah `postgres` siap:

```yaml
migrate:
  build:
    context: .
    dockerfile: apps/web/Dockerfile.migrate
  restart: "no"
  depends_on:
    postgres:
      condition: service_healthy
  environment:
    DATABASE_URL: ${DATABASE_URL}
```

`orchestrator` dan `web` menunggu `migrate: service_completed_successfully` sebelum start.

### Manual (tanpa Docker)

```bash
cd apps/web
DATABASE_URL='postgresql://user:pass@host:5432/db' \
  npx prisma migrate deploy --schema=../../packages/db/prisma/schema.prisma
```

Migrasi idempoten: aman dijalankan ulang, hanya migrasi baru yang diterapkan.

Rollback bukan `migrate down` (Prisma tidak mendukung). Restore dari backup DB, atau hapus objek secara manual (destruktif, butuh konfirmasi eksplisit).

## 3. Seed Akun SUPERADMIN

Akun admin dibuat dari environment, **tidak ada kredensial hardcoded**:

```bash
cd apps/web
ADMIN_EMAIL="admin@domain-kamu" \
ADMIN_PASSWORD="password_minimal_12_karakter" \
DATABASE_URL='postgresql://user:pass@host:5432/db' \
npm run seed:admin
```

- Jika email belum ada → dibuat sebagai SUPERADMIN
- Jika email sudah ada sebagai USER → perlu `ADMIN_PROMOTE=1` untuk menaikkan peran
- Jika sudah SUPERADMIN → pesan "sudah SUPERADMIN" (idempoten)
- Password di-hash dengan bcrypt (cost 12), tidak dicatat log

## 3.5. Seed Paket SaaS (Plan)

Seed paket sewa bot & jadibot (idempoten via `upsert` by `slug`, aman dijalankan ulang):

```bash
cd packages/db
DATABASE_URL='postgresql://user:pass@host:5432/db' \
  node prisma/seed.js
```

Hasil: 7 paket (trial 1 hari, sewa-bot 1/3/6 bulan, jadibot 1/3/6 bulan) masing-masing dengan `dailyAiLimit` dan `dailyDlLimit` yang digunakan untuk enforcing kuota harian.

## 4. Menjalankan Service (Docker Compose)

File produksi: `docker-compose.prod.yml` (root) dan `apps/docker-compose.prod.yml` (alternatif env_file).

```bash
docker compose -f docker-compose.prod.yml up -d
```

Urutan otomatis:
1. `postgres` → siap (healthcheck)
2. `migrate` → `prisma migrate deploy`
3. `orchestrator` → start setelah migrate selesai
4. `web` → start setelah migrate selesai

## 5. Verifikasi Setelah Deploy

```bash
# Health
curl https://domain/api/health          # {"status":"ok",...}
curl https://domain:4001/health         # {"ok":true,...}

# Slot VPS
curl -H "x-internal-secret: $ORCHESTRATOR_SECRET" https://domain:4001/slots

# Halaman publik
curl -I https://domain/                 # 200
curl -I https://domain/login            # 200
curl -I https://domain/dashboard        # 307 (redirect login jika belum session)
curl -I https://domain/admin            # 307 (redirect login jika belum session)

# Build & test (web)
cd apps/web && npm run build && npm test
```

## 6. Catatan Penting

- `PAIRING_NUMBER` / `OWNER_NUMBER` wajib diisi di web agar Sewa Bot (nomor owner) bisa dijalankan.
- Web dan orchestrator harus pakai `ORCHESTRATOR_SECRET` yang sama.
- `ENCRYPTION_KEY` wajib diisi di web untuk enkripsi config instance.
- Audit keamanan penuh belum dijalankan (nonaktif per constraint fase ini).
- Jangan push secret ke git. `.env` lokal hanya konfigurasi bot, bukan produksi.
