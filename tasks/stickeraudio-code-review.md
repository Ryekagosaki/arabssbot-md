# Code Review Report — `.stickeraudio` / `.sa`

## Files Reviewed

| File | Role |
|------|------|
| `src/commands/registry.js` | Command handler (line 658-689) |
| `src/lib/sound-sticker.js` | Native sound sticker builder |
| `src/lib/media.js` | FFmpeg helpers (`checkFfmpeg`, `runFfmpeg`, `runFfprobe`, `withTempDir`) |

---

## 1. Handler: `src/commands/registry.js` (lines 658-689)

### What it does
1. Cek FFmpeg via `checkFfmpeg()` → early return kalau tidak ada (line 659).
2. `getMediaContext(msg, normalized)` → deteksi media (video/image/doc).
3. `getQuotedAudio(msg, normalized)` → deteksi audio dari quoted message.
4. Validasi media type harus `video` atau `image` (line 663-667).
5. Download media + audio buffer, lalu panggil `createAndSendSoundSticker(...)`.
6. Jika `res.mode === "sticker-plus-audio-fallback"` → reply info mode kompatibilitas (line 685-687).

### Issues

| # | Issue | Location | Severity |
|---|-------|----------|----------|
| ISS-01 | Handler **tidak dibungkus `__runSafeCmd`** (beda dengan `media50` line 540, `tools50` line 538, dll). Error yang dilempar `createAndSendSoundSticker` (termasuk `ERR_AUDIO_TOO_LONG`) akan ke **global catch** di line 306-1327 → user lihat pesan generic `"⚠️ Terjadi kendala pada command *.stickeraudio*: ..."` | line 658-689 | Medium |
| ISS-02 | `ERR_AUDIO_TOO_LONG` dilempar di sound-sticker.js line 120/161 tapi **tidak ditangkap khusus** di handler. Idealnya: clamp diam-diam atau reply ramah `"Audio terlalu panjang, dipotong ke 5 detik."` | line 120/161 | Medium |
| ISS-03 | `checkFfmpeg()` dipanggil 2x: registry.js line 659 (early return) dan sound-sticker.js line 187 (safety net via `wrapFfmpegError`). Minor redundancy, tidak berbahaya. | line 659, line 187 | Low |

### What's OK
- FFmpeg early check dengan pesan ramah Bahasa Indonesia (line 659).
- Validasi media type video/image sebelum render (line 663-667).
- Fallback mode info reply (line 685-687).
- Tidak ada `catch {}` kosong di handler stickeraudio.
- Tidak ada `throw 'Not implemented'`.

---

## 2. `getMediaContext()` — `registry.js` lines 152-200

### Coverage
| Case | Code | Status |
|------|------|--------|
| `imageMessage` langsung | line 181 | ✅ |
| `videoMessage` langsung | line 182 | ✅ |
| `documentMessage` video/* | line 177-179, 183 | ✅ (TC3 supported) |
| `documentMessage` audio/* | line 183 (type audio) | ✅ |
| `audioMessage` langsung | line 184 | ✅ |
| `stickerMessage` langsung | line 185 | ✅ |
| Raw message fallback (image/video/doc/audio/sticker) | line 187-191 | ✅ |
| Quoted: image/video/audio/sticker/doc | line 193-197 | ✅ |
| Quoted document video/* | line 198 | ✅ |

### What's OK
- `isVideoDocument` (line 177-179) deteksi mimetype `video/` dan `audio/` → TC3 (video document) didukung.
- Tangani quoted message via `contextInfo.quotedMessage` + `normalizeMessageContent`.
- Return `null` kalau tidak ada media yang cocok → handler kasih usage error.

---

## 3. `getQuotedAudio()` — `registry.js` lines 202-235

### Coverage
| Case | Code | Status |
|------|------|--------|
| Quoted `audioMessage` | line 220-226 | ✅ (TC2 supported) |
| Quoted `documentMessage` audio/* | line 231-235 | ✅ |
| Raw audioMessage fallback | (lihat full function) | ✅ |

### What's OK
- Return `null` kalau tidak ada quoted audio.
- `wrapQuoted` helper (line 168-175) membuat `key` lengkap untuk quoted message (remoteJid, stanzaId, participant).

---

## 4. `createAndSendSoundSticker()` — `src/lib/sound-sticker.js` lines 68-189

### Behavior
| Case | Code | Status |
|------|------|--------|
| Clamp durasi ≤ 5 detik | line 15 (`MAX_SOUND_STICKER_SEC`), line 118, 159 (`Math.min`) | ✅ (TC5) |
| Audio > 5 detik → throw `ERR_AUDIO_TOO_LONG` | line 120, 161 | ⚠️ (throw, tidak di-handle khusus di handler) |
| Video tanpa audio stream → throw `ERR_NO_AUDIO_IN_VIDEO` | line 133, 153, 164 | ✅ (TC4) |
| FFmpeg error → `wrapFfmpegError` → `ERR_FFMPEG_NOT_FOUND` / `ERR_FFMPEG_FAILED` | line 184-187 | ✅ (TC6) |
| FFprobe error → `wrapFfmpegError` → `ERR_FFPROBE_NOT_FOUND` / `ERR_UNSUPPORTED_FORMAT` | line 106-112, 124-130, 136-142 | ✅ |
| Duration invalid (NaN/<=0) → throw `ERR_DURATION_INVALID` | line 116, 156-158 | ✅ |
| WebP size fallback (re-render lebih rendah kualitas) | line 132-139 | ✅ |
| Proto patch untuk native sound sticker (`_audioMessage`) | line 18-56, 26-46 | ✅ |

### Error constants (Bahasa Indonesia) — lines 17-25
| Constant | Message |
|----------|---------|
| `ERR_FFMPEG_NOT_FOUND` | `"FFmpeg tidak terpasang. Install ffmpeg terlebih dahulu."` |
| `ERR_FFPROBE_NOT_FOUND` | `"FFprobe tidak terpasang. Install ffmpeg terlebih dahulu."` |
| `ERR_NO_VISUAL` | `"Visual (gambar/video) tidak boleh kosong."` |
| `ERR_INVALID_AUDIO` | `"Audio buffer tidak valid."` |
| `ERR_NO_AUDIO_IN_VIDEO` | `"Video tidak punya suara. Kirim video bersuara atau reply audio dengan gambar."` |
| `ERR_AUDIO_TOO_LONG` | `"Audio terlalu panjang (maksimal 5 detik)."` |
| `ERR_UNSUPPORTED_FORMAT` | `"Format tidak didukung atau file rusak."` |
| `ERR_DURATION_INVALID` | `"Durasi audio/video tidak valid."` |
| `ERR_FFMPEG_FAILED` | `"Gagal memproses media. Coba file lain atau format berbeda."` |

### What's OK
- Semua `try-catch` di sekitar `runFfprobe` dan `runFfmpeg` (line 106-112, 124-130, 136-142, 184-187) — **tidak ada catch kosong**.
- Tidak ada `throw 'Not implemented'`.
- `withTempDir` membersihkan temp dir secara otomatis (line 27-34 di media.js) — no resource leak.

---

## 5. Empty Catch & "Not implemented" Scan

### Empty `catch {}` in repo (tidak ada di file stickeraudio)

| File | Lines | Catatan |
|------|-------|---------|
| `src/commands/group50.js` | 42, 72, 100, 231 | Bukan file stickeraudio |
| `src/commands/owner50.js` | 337 | Bukan file stickeraudio |
| `src/commands/music50.js` | 86 | Bukan file stickeraudio |
| `src/commands/downloader.js` | 263 | Bukan file stickeraudio |
| `src/lib/*.js` | banyak | Utilitas, bukan handler stickeraudio |
| `src/commands/registry.js` | **Tidak ada** di handler stickeraudio | ✅ Aman |

### `throw 'Not implemented'` / `throw new Error("Not implemented"`
- **Tidak ditemukan** di `src/commands/registry.js` dan `src/lib/sound-sticker.js`. ✅

---

## Summary

| Aspek | Hasil |
|-------|-------|
| TC1-TC10 coverage | Semua dicakup oleh `getMediaContext` + `getQuotedAudio` + `createAndSendSoundSticker` |
| Empty catch di handler stickeraudio | Tidak ada ✅ |
| `throw 'Not implemented'` | Tidak ada ✅ |
| FFmpeg friendly error | ✅ (line 659 + ERR_FFMPEG_NOT_FOUND) |
| No-audio video error | ✅ (`ERR_NO_AUDIO_IN_VIDEO`) |
| 5-detik clamp | ✅ (`MAX_SOUND_STICKER_SEC = 5`) |
| Video document support | ✅ (`isVideoDocument` line 177-179) |
| Handler try-catch lokal | ❌ TIDAK ada (pakai global catch line 306-1327) |

### Rekomendasi Fix (opsional, non-blocking)
1. Wrap handler stickeraudio dengan `__runSafeCmd("stickeraudio", false, ...)` agar konsisten dengan command lain.
2. Tangkap `ERR_AUDIO_TOO_LONG` di handler → reply ramah `"✅ Audio dipotong ke 5 detik."` alih-alih throw error ke global catch.

---

## Test File
- `tasks/stickeraudio-test.md` — berisi TC1-TC10 + verification checklist + known issues.