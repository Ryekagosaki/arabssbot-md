# Capability Map: SaaS Dashboard & Provisioning — V1

| Module id | Responsibility | Depends on | Status existing |
|---|---|---|---|
| `identity` | Role model, admin bootstrap via env, session role gating | — | role ada, bootstrap admin belum |
| `billing` | Plan, checkout, webhook, subscription, transaction | `identity` | sebagian besar ada |
| `provisioning` | SEWA_BOT worker nomor owner + JADIBOT pairing nomor user | `identity`, `billing` | JADIBOT ada, SEWA_BOT belum jalan |
| `user-console` | Dashboard pelanggan: langganan, sewa, pairing, usage, transaksi | `identity`, `billing`, `provisioning` | ada, masih bercampur |
| `admin-console` | Dashboard operator: KPI, user, plan, worker, rental, tx, health | `identity`, `billing`, `provisioning` | ada, fitur terbatas |

Build order: `identity` → `billing` → `provisioning` → `user-console` + `admin-console` (bisa paralel setelah provisioning kontrak API tetap).

Boundary antar modul:
- `identity` mengekspos `role` di session; konsumen tidak boleh menentukan role sendiri.
- `provisioning` mengekspos status instance/rental; dashboard hanya menampilkan, bukan mengubah langsung.
- `admin-console` memakai API `/api/admin/*` yang sudah di-gate `SUPERADMIN`; tidak pernah memanggil API user.
