# Algoritma: Bootstrap schema DB di produksi

Masalah: image produksi hanya menjalankan `prisma generate` (membuat client),
bukan membuat tabel. Tidak ada folder `migrations/`. DB fresh → semua query gagal.

## Algoritma

1. Simpan schema awal sebagai migrasi:
   - `packages/db/prisma/migrations/20261216000000_init/migration.sql`
   - dihasilkan dari `prisma migrate diff --from-empty --to-schema-datamodel ... --script`
   - `packages/db/prisma/migrations/migration_lock.toml` → `provider = "postgresql"`
2. Image one-shot `apps/web/Dockerfile.migrate`:
   - copy `packages/db` (termasuk migrasi) + `apps/web/package.json`
   - `npm install --legacy-peer-deps`
   - CMD: `prisma migrate deploy --schema=../../packages/db/prisma/schema.prisma`
3. Compose menambah service `migrate`:
   - `depends_on: postgres: service_healthy`
   - `restart: "no"`
   - `DATABASE_URL` dari environment
4. `orchestrator` dan `web` menunggu `migrate: service_completed_successfully`
   sebelum start. Tidak ada service yang query DB sebelum tabel ada.
5. `prisma` ditambahkan ke devDependencies `apps/web` supaya CLI tersedia
   secara deterministik di image (sebelumnya mengandalkan `npx` download).

Dua file compose diperbarui: `docker-compose.prod.yml` (root, env via `${...}`)
dan `apps/docker-compose.prod.yml` (env via `env_file`).

## Sifat operasi

- `migrate deploy` idempoten: aman dijalankan ulang, hanya migrasi belum
  ter-apply yang dieksekusi.
- Migrasi awal bersifat **add-only** (CREATE TYPE/TABLE/INDEX/FK). Tidak ada
  DROP/UPDATE data.
- Rollback bukan `migrate down` (Prisma tidak punya). Restore dari backup DB,
  atau hapus objek secara manual — destruktif, butuh konfirmasi eksplisit.

## Verifikasi

```
cd apps/web && DATABASE_URL='postgresql://u:p@localhost/db' \
  npx prisma validate --schema ../../packages/db/prisma/schema.prisma
npx prisma migrate diff --from-empty --to-schema-datamodel ../../packages/db/prisma/schema.prisma --script \
  | diff -q - ../../packages/db/prisma/migrations/20261216000000_init/migration.sql
python3 -c "import yaml;yaml.safe_load(open('../../docker-compose.prod.yml'))"
node --check apps/orchestrator/server.js
node scripts/check-floor.mjs --scope apps/web --scope apps/orchestrator --scope packages/db --scope tasks
```

## Catatan

- `migration.sql`, `migration_lock.toml`, dan `Dockerfile.migrate` masih untracked —
  wajib di-`git add` saat commit, kalau tidak image migrate tidak punya migrasi.
- Env produksi wajib: `DATABASE_URL` (sama persis untuk postgres, migrate, web,
  orchestrator), `NEXTAUTH_SECRET`, `ORCHESTRATOR_SECRET`, `ENCRYPTION_KEY`,
  `TRIPAY_*`, `CLOUDFLARE_TUNNEL_TOKEN`.
