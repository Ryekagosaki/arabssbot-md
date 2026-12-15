# ArabssBot MD — Production Operations

## Menjalankan Bot (Termux 24/7)
- `./start.sh` — Menjalankan bot dengan `termux-wake-lock` + auto-restart loop.
- `pm2 start ecosystem.config.cjs` — Opsi alternatif menggunakan PM2 (auto-restart di 450MB RAM).

## Perintah Maintenance CLI
- `npm run doctor` — Cek Node.js, ffmpeg, ffprobe, yt-dlp, JSON integrity, dan syntax semua modul.
- `npm run check` — Cek syntax seluruh `src/` + deteksi duplikat nama command.
- `npm run logs` — Tampilkan 40 baris log produksi terbaru hari ini (`data/logs/`).
- `npm run backup` — Backup kode & konfigurasi ke `/sdcard/Download/arabsBot-backup-*.tar.gz`.
- `npm run restore` — Restore dari backup terbaru di `/sdcard/Download`.

## Konfigurasi via WhatsApp (Private Chat Owner)
- `.setapikey <gemini|openai|groq|openrouter> <token>`
- `.testapikey <provider>`
- `.cekconfig`, `.sysinfo`, `.selfmode`, `.publicmode`, `.anticall on/off`, `.maintenance on/off`
