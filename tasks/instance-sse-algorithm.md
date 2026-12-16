# Algoritma: Jembatan SSE Orchestrator → Dashboard

Tujuan: kode pairing dan log worker tampil di dashboard meski orchestrator mengirim
**named events**, bukan `message` biasa.

## Masalah

`apps/orchestrator/server.js:16` menulis:

```
event: <nama>
data: <json>

```

Event yang dipakai: `status`, `pairing`, `log`.
Sebelumnya dashboard hanya memasang `es.onmessage`, yang hanya menerima event
tanpa field `event:` (default `message`). Akibatnya `pairingCode` tidak pernah sampai.

## Algoritma

1. `connectSse(instanceId)`
   1. Tutup stream lama, kosongkan `pairingCode`, set `liveLog` = "Menghubungkan...".
   2. Buat `EventSource('/api/instances/<id>/stream')`, simpan di `streamRef`.
   3. Pasang listener untuk `status`, `pairing`, `log`, plus `onmessage` (legacy).
   4. Pasang `onerror` → tutup stream, nullkan ref (EventSource tidak auto-reconnect
      setelah `close()`).

2. `parseInstanceEvent(eventName, rawData)` → `Action[]`
   1. `JSON.parse(rawData)`. Gagal → `[{type:'log', line: rawData}]`.
   2. `event === 'pairing'` → `[{type:'pairing', code: payload.pairingCode}]`.
   3. `event === 'log'` → `[{type:'log', line: payload.line}]`.
   4. `event === 'status'`:
      - ada `pairingCode` → aksi `pairing` (snapshot awal saat klien baru connect)
      - `status` ∈ {`CONNECTED`, `STOPPED`, `EXPIRED`} → aksi `terminal`
   5. Event tanpa nama (legacy): `type === 'pairing_code'` → `pairing`,
      `type === 'connected'` → `terminal`, ada `line` → `log`.
   6. Lainnya → `[]` (abaikan).

3. Eksekusi aksi
   - `pairing` → `setPairingCode(code)` → tampilkan kotak 8-digit.
   - `log` → `setLiveLog(line)` → baris log terakhir.
   - `terminal` → `es.close()`, `streamRef = null`, `loadDashboard()`
     (status instance di refresh dari DB).

## Tabel pemetaan

| Event orchestrator | Payload | Aksi dashboard |
|---|---|---|
| `status` (snapshot) | `{status:'PAIRING', pairingCode:'A8K2-9P4M'}` | pairing |
| `status` | `{status:'CONNECTED'}` | terminal + refresh |
| `status` | `{status:'STOPPED'}` / `{status:'EXPIRED'}` | terminal + refresh |
| `status` | `{status:'PAIRING'}` | tidak ada |
| `pairing` | `{pairingCode:'1234-5678'}` | pairing |
| `log` | `{line:'[stdout] ...'}` | log |
| `message` (legacy) | `{type:'pairing_code', code:'...'}` | pairing |
| payload rusak | teks apa pun | log apa adanya |

## Edge case

- Snapshot `status` bisa membawa `pairingCode` saat worker sudah pairing sebelum
  dashboard connect — kode tetap tampil.
- Terminal status menutup stream agar tidak menyisakan koneksi idle.
- `onerror` menutup stream; tidak ada retry tak terbatas.
- Payload tanpa field dikenal diabaikan, tidak melempar error.

## Verifikasi

```
cd apps/web && node --test tests/instance-sse.test.mjs   # 8/8 pass
cd apps/web && npm run build                              # compile sukses
```

File terkait:
- `apps/web/src/lib/instance-sse.js` — parser murni, mudah dites
- `apps/web/src/app/dashboard/page.jsx` — pemasang listener + eksekusi aksi
- `apps/web/tests/instance-sse.test.mjs` — 8 kasus happy/error/boundary
