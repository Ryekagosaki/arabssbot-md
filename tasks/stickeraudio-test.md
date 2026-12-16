# Manual Verification Test Cases — `.stickeraudio` / `.sa`

> **Scope**: Read-only verification. JANGAN jalankan bot (butuh WhatsApp live). Checklist ini untuk validasi manual oleh tester.

---

## Test Environment Setup

| Item | Required |
|------|----------|
| Bot running | ✅ |
| FFmpeg terpasang (`ffmpeg -version`) | ✅ |
| Test media files (video dengan suara, video tanpa suara, gambar, audio/voice note, video document) | ✅ |
| WhatsApp account untuk kirim/terima | ✅ |

---

## Test Cases

### TC1 — Video bersuara + caption `.stickeraudio` → native sound sticker
**Precondition**: Video MP4 dengan audio track (durasi ≥ 3 detik)
**Steps**:
1. Kirim video bersuara dengan caption `.stickeraudio`
2. Tunggu reply "⏳ Merender Native Sound Sticker..."
3. Ambal hasil sticker
**Expected**:
- Bot balas stiker (WebP animated)
- Stiker main suara saat di-tap di WhatsApp (native sound sticker)
- Durasi audio ≤ 5 detik (clamp)
- Caption/info packname/author terisi

---

### TC2 — Gambar + reply voice note/audio + caption `.stickeraudio` → sound sticker
**Precondition**: Gambar (JPG/PNG/WEBP) + reply ke audio message atau voice note (PTT)
**Steps**:
1. Kirim gambar
2. Reply gambar tersebut dengan voice note/audio
3. Caption `.stickeraudio` pada reply
4. Tunggu render
**Expected**:
- Stiker static (non-animated) dengan suara
- Suara diambil dari audio/voice note yang di-reply
- Durasi audio ≤ 5 detik
- Mode kompatibilitas (fallback) TIDAK muncul jika native berhasil

---

### TC3 — Video document (bukan `videoMessage`) + caption `.stickeraudio` → didukung
**Precondition**: File video dikirim sebagai **Document** (mimetype `video/mp4`, `video/3gpp`, dll), bukan sebagai Video Message
**Steps**:
1. Kirim video sebagai Document (attach → Document → pilih video)
2. Caption `.stickeraudio`
3. Tunggu render
**Expected**:
- `getMediaContext` deteksi `documentMessage` dengan mimetype `video/*` → type `"video"`
- Render berhasil seperti TC1
- **Verifikasi kode**: `isVideoDocument` di line 177-179 handle ini

---

### TC4 — Video tanpa suara → error `"Video tidak punya suara"`
**Precondition**: Video MP4 **tanpa audio track** (hanya visual)
**Steps**:
1. Kirim video tanpa suara dengan caption `.stickeraudio`
2. Ambal reply error
**Expected**:
- Bot balas: `❌ Video tidak punya suara. Kirim video bersuara atau reply audio dengan gambar.`
- **Kode**: `ERR_NO_AUDIO_IN_VIDEO` di sound-sticker.js line 21, dilempar line 133/153/164
- TIDAK crash, TIDAK kirim stiker rusak

---

### TC5 — Audio > 5 detik → clamp 5 detik
**Precondition**: Audio/voice note/video dengan durasi > 5 detik (mis. 10 detik)
**Steps**:
1. Kirim video bersuara 10 detik + `.stickeraudio` ATAU gambar + reply audio 10 detik + `.stickeraudio`
2. Ambal stiker
3. Putar stiker, catat durasi putar
**Expected**:
- Durasi audio stiker **maksimal 5 detik** (clamp)
- **Kode**: `MAX_SOUND_STICKER_SEC = 5` line 15, `Math.min(parsed, MAX_SOUND_STICKER_SEC)` line 118/159
- Jika audio > 5 detik: dilempar `ERR_AUDIO_TOO_LONG` line 120/161 TAPI di handler (line 672-688) error ini **tidak ditangkap khusus** → akan ke global catch → user lihat error generic. **Catatan**: ini potential UX issue (lihat Code Review).

---

### TC6 — FFmpeg tidak terpasang → error friendly
**Precondition**: `ffmpeg` binary **tidak ada** di PATH (rename/sementara `mv /usr/bin/ffmpeg /usr/bin/ffmpeg.bak`)
**Steps**:
1. Kirim video/gambar+audio dengan `.stickeraudio`
2. Ambal reply
**Expected**:
- Bot balas: `❌ FFmpeg belum terpasang! Jalankan \`pkg install ffmpeg\` di Termux.`
- **Kode**: `checkFfmpeg()` di registry.js line 659 return `false` → early return
- TIDAK sampai ke `createAndSendSoundSticker`
- **Restore FFmpeg** setelah test

---

### TC7 — Gambar saja (tanpa audio/reply) → error usage
**Precondition**: Kirim gambar tanpa reply audio, caption `.stickeraudio`
**Expected**:
- Bot balas usage: `🔊 Kirim *video bersuara* dengan caption *.stickeraudio*, atau kirim *gambar* sambil me-reply *audio/voice note*!`
- **Kode**: registry.js line 663-667

---

### TC8 — Reply audio tapi bukan ke gambar/video → error usage
**Precondition**: Reply ke audio message dengan caption `.stickeraudio` (tanpa visual media di quoted)
**Expected**:
- Usage error sama TC7
- `getQuotedAudio` return audio tapi `getMediaContext` return null (karena quoted bukan image/video) → line 663 gagal

---

### TC9 — Video document audio/* (audio file as document) → type audio
**Precondition**: File audio (MP3/OGG) dikirim sebagai Document
**Steps**:
1. Kirim audio sebagai Document + caption `.stickeraudio`
**Expected**:
- `getMediaContext` return type `"audio"` (line 183)
- Handler reject karena type bukan video/image → usage error (TC7)
- **Ini benar**: `.stickeraudio` butuh visual (image/video) + audio terpisah

---

### TC10 — Sticker reply → error usage
**Precondition**: Reply ke sticker dengan `.stickeraudio`
**Expected**: Usage error (sticker bukan visual yang didukung untuk sound sticker)

---

## Verification Checklist (Code Review)

| Check | Status | Evidence |
|-------|--------|----------|
| `getMediaContext` handle `videoMessage` | ✅ | line 182 |
| `getMediaContext` handle `imageMessage` | ✅ | line 181 |
| `getMediaContext` handle `documentMessage` video/* | ✅ | line 177-179, 183 |
| `getMediaContext` handle `documentMessage` audio/* | ✅ | line 183 (type audio) |
| `getMediaContext` handle quoted image/video/audio/sticker/doc | ✅ | line 193-197 |
| `getQuotedAudio` handle quoted `audioMessage` | ✅ | line 220-226 |
| `getQuotedAudio` handle quoted `documentMessage` audio/* | ✅ | line 231-235 |
| `createAndSendSoundSticker` clamp 5 detik | ✅ | line 15, 118, 159 |
| `createAndSendSoundSticker` throw no-audio error | ✅ | line 133, 153, 164 (`ERR_NO_AUDIO_IN_VIDEO`) |
| `createAndSendSoundSticker` throw ffmpeg not found | ✅ | line 187 (`wrapFfmpegError` → `ERR_FFMPEG_NOT_FOUND`) |
| Handler early check FFmpeg | ✅ | registry.js line 659 |
| Handler try-catch wrapper | ⚠️ | **TIDAK ada try-catch lokal**; pakai global catch line 306-1327 |
| Empty catch `{}` di handler stickeraudio | ✅ | **TIDAK ada** (aman) |
| `throw 'Not implemented'` | ✅ | **TIDAK ada** di kode terkait |
| Error messages user-friendly (Bahasa Indonesia) | ✅ | Semua `ERR_*` const Bahasa Indonesia |

---

## Known Issues / Follow-up

| ID | Issue | Severity | Suggestion |
|----|-------|----------|------------|
| ISS-01 | `ERR_AUDIO_TOO_LONG` dilempar tapi tidak ditangkap khusus di handler → user dapat error generic "Gagal memproses..." | Medium | Tangkap error ini di handler, reply: `⚠️ Audio terlalu panjang (maks 5 detik). Dipotong otomatis.` ATAU clamp diam-diam tanpa throw. |
| ISS-02 | Handler stickeraudio tidak di-wrap `__runSafeCmd` (berbeda dengan media50/tools50 dll) | Low | Konsistenkan: pindah ke `handleMedia50Command` ATAU wrap manual `__runSafeCmd("stickeraudio", false, ...)` |
| ISS-03 | `getMediaContext` return type `"audio"` untuk document audio/* tapi handler reject (hanya video/image) | Info | By design — sound sticker butuh visual. OK. |
| ISS-04 | `checkFfmpeg()` dipanggil 2x: registry.js line 659 DAN sound-sticker.js line 187 (via wrapFfmpegError) | Low | Minor: registry check early return sudah cukup. sound-sticker throw sebagai safety net. OK. |

---

## How to Run Verification

```bash
# 1. Pastikan FFmpeg terpasang
ffmpeg -version

# 2. Jalankan bot
npm start

# 3. Manual test TC1-TC10 di WhatsApp

# 4. Test TC6 (FFmpeg tidak ada) — temporary rename:
sudo mv /usr/bin/ffmpeg /usr/bin/ffmpeg.bak
# test...
sudo mv /usr/bin/ffmpeg.bak /usr/bin/ffmpeg
```

---

## Sign-off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Test Engineer | - | - | - |
| Developer | - | - | - |