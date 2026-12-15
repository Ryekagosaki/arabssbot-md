# ArabssBot MD

Bot WhatsApp multi-platform modular dengan **500+ command** (10 kategori), **Auto-Installer Lintas OS**, dan **Arsitektur Production-Ready**.

## Jalankan di OS Mana Saja
Setiap kali menjalankan `npm start` atau `npm run daemon`, `scripts/bootstrap.mjs` otomatis mendeteksi OS (`pkg`, `apt-get`, `pacman`, `dnf`, `apk`, `emerge`, `brew`, `winget`, `choco`) dan meng-install dependensi npm, `ffmpeg`, serta `yt-dlp` yang belum terpasang.

- **Termux / Linux / macOS:** `npm run daemon` (atau `./start.sh` di Termux)
- **Windows:** klik 2x `start.bat` atau `npm run daemon`
- **Docker:** `docker compose up -d`
- **VPS Linux (Systemd):** pasang `deploy/arabssbot.service`
- **PM2:** `pm2 start ecosystem.config.cjs`

## 10 Kategori Command (500+ Total)
`downloader`, `tools50`, `media50` (sticker & image/video), `games50`, `dev50`, `group50`, `ai50`, `owner50`, `music50`, `search50`.

## Smart Systems & Production Stack
- **Smart AI Cascade Failover:** `Gemini → Groq → OpenAI → Pollinations` dengan cool-down otomatis 5 menit.
- **Smart Natural Chat & Media:** Auto-reply saat di-reply/mention dan auto-sticker dari caption `"stiker"`.
- **Moderasi Grup Real-Time & Persisten:** `antilink` (whitelist domain aman), `antitoxic`, `antispam` + `anti-raid` auto-lock 60s, `antiviewonce`, `afk`, `muteuser`, `welcome`/`goodbye`, `grupstats` (`data/group-state.json`).
- **Ketahanan Produksi:** `task-queue.js` (antrean proses berat), `http-retry.js`, `smart-cache.js` (TTL 3 menit), `reconnect-guard.js` (exponential backoff), `atomic-fs.js` (anti-korup + self-healing recovery), `prod-logger.js` (auto-redact API key), `owner-alert.js`, `health-server.js`, dan `typo-suggest.js`.

## Script Operasional
Jalankan `npm run ops` untuk melihat seluruh perintah maintenance (`preflight`, `doctor`, `status`, `test`, `check`, `logs`, `backup`, `restore`, `manifest`, `verify`, `prune`, `update-deps`, `setup-boot`, `reset-session`).
