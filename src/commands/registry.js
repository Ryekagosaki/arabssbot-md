import { checkTenantCommandPolicy, checkTenantUsage, categorizeCommand } from "../lib/tenant-guard.js";
import { formatFriendlyError } from "../lib/graceful-errors.js";
import { notifyOwnerAlert } from "../lib/owner-alert.js";
import { getRoleFlags } from "../lib/command-acl.js";
import { suggestCommands } from "../lib/typo-suggest.js";
import { recordCommand, recordError } from "../lib/prod-metrics.js";
import { heavyQueue } from "../lib/task-queue.js";
import { logProd } from "../lib/prod-logger.js";
const __cooldowns = new Map();
import { loadBotConfig } from "../lib/bot-config.js";
import { handleSearch50Command, SEARCH50_COMMANDS } from "./search50.js";
import { handleMusic50Command, MUSIC50_COMMANDS } from "./music50.js";
import { handleOwner50Command, OWNER50_COMMANDS } from "./owner50.js";
import { handleAi50Command, AI50_COMMANDS } from "./ai50.js";
import { handleGroup50Command, GROUP50_COMMANDS } from "./group50.js";
import { DEV50_MENU_ITEMS, handleDev50Command } from "./dev50.js";
import { GAMES50_MENU_ITEMS, handleGames50Command, checkGames50Answer } from "./games50.js";
import { MEDIA50_MENU_ITEMS, handleMedia50Command } from "./media50.js";
import { TOOLS50_MENU_ITEMS, handleTools50Command } from "./tools50.js";
import { DOWNLOADER_MENU_ITEMS, handleDownloaderCommand } from "./downloader.js";
import { logRow } from "../lib/logger.js";
import { codeToVideo } from "../lib/code2vid.js";
import crypto from "node:crypto";
import os from "node:os";
import { downloadMediaMessage, normalizeMessageContent } from "@rexxhayanasi/elaina-baileys";
import { config } from "../config.js";
import { fetchBuffer, fetchJson } from "../lib/http.js";
import {
  checkFfmpeg,
  convertAudioEffect,
  imageToWebpSticker,
  videoToWebpSticker,
  webpToPng,
} from "../lib/media.js";
import { createAndSendSoundSticker } from "../lib/sound-sticker.js";
import { getWibGreeting, sendButtonMenu } from "../lib/menu-helper.js";

const activeGames = new Map();

export const MENU_CATEGORIES = [
  {
    id: "submenu_ai",
    title: "🤖 AI & Chatbot",
    desc: "Asisten AI, ringkasan & otomasi pintar (Siap diisi 50 CMD)",
    commands: AI50_COMMANDS.map((c) => ({ cmd: c, name: c, desc: "AI & Prompt Assistant" })),
  },
  {
    id: "submenu_sticker",
    title: "🎨 Image & Sticker",
    desc: "Pembuat stiker, stiker audio, quote chat & konversi gambar",
    commands: [
      ...MEDIA50_MENU_ITEMS,
      { cmd: ".sticker", desc: "Gambar/video/GIF jadi stiker WebP (alias .s)" },
      { cmd: ".stickeraudio", desc: "Video bersuara / gambar+audio jadi Sticker Audio (alias .sa)" },
      { cmd: ".toimg", desc: "Reply stiker untuk ubah ke PNG" },
      { cmd: ".qc <teks>", desc: "Buat stiker quote chat bergaya Tweet/iPhone" },
    ],
  },
  {
    id: "submenu_downloader",
    title: "📥 Downloader",
    desc: "Unduh video TikTok, IG, FB, X & media sosial",
    commands: [
      ...DOWNLOADER_MENU_ITEMS,
      { cmd: ".tiktok <url>", desc: "Download video TikTok tanpa watermark" },
      { cmd: ".aio <url>", desc: "All-in-One Downloader IG / FB / X / TikTok" },
    ],
  },
  {
    id: "submenu_search",
    title: "🔍 Search & Islami",
    desc: "Cuaca, BMKG, Wikipedia, Al-Qur'an, Jadwal Sholat & Kurs",
    commands: SEARCH50_COMMANDS.map((c) => ({ cmd: c, name: c, desc: "Search, Info & Edukasi" })),
  },
  {
    id: "submenu_games",
    title: "🎮 Games & Fun",
    desc: "Anime, Waifu, Pokemon, Meme, Quiz & Hiburan",
    commands: [
      ...GAMES50_MENU_ITEMS,
      { cmd: ".anime <judul>", desc: "Cari info & skor anime (Jikan/AniList)" },
      { cmd: ".waifu", desc: "Gambar waifu anime acak" },
      { cmd: ".neko", desc: "Gambar neko anime acak" },
      { cmd: ".pokemon <nama>", desc: "Info stat & tipe Pokemon" },
      { cmd: ".meme", desc: "Meme acak" },
      { cmd: ".joke", desc: "Joke acak" },
      { cmd: ".quote", desc: "Kutipan motivasi" },
      { cmd: ".tebakkata", desc: "Game tebak kata interaktif" },
      { cmd: ".mathquiz", desc: "Game kuis matematika cepat" },
      { cmd: ".khodam <nama>", desc: "Cek khodam lucu berdasarkan nama" },
    ],
  },
  {
    id: "submenu_tools",
    title: "🛠️ Tools & Utilities",
    desc: "QR Code, Shortlink, Screenshot Web, Kalkulator & Password",
    commands: [
      ...DEV50_MENU_ITEMS,
      ...TOOLS50_MENU_ITEMS,
      { cmd: ".waktu", desc: "Jam dunia real-time (WIB, WITA, WIT, Makkah, Tokyo)" },
      { cmd: ".acak <min-max | opsi>", desc: "Acak angka atau pilih opsi acak dari daftar" },
      { cmd: ".cekusia <YYYY-MM-DD>", desc: "Cek umur detail, hari lahir, zodiak & countdown ultah" },
      { cmd: ".konversi <nilai> <dari> ke <tujuan>", desc: "Konversi panjang, berat & suhu (km/m/kg/lb/c/f)" },
      { cmd: ".morse <enc|dec> <teks>", desc: "Konversi teks ke Sandi Morse dan sebaliknya" },
      { cmd: ".terbilang <angka>", desc: "Ubah angka menjadi kata-kata Bahasa Indonesia" },
      { cmd: ".suit <batu|gunting|kertas>", desc: "Main Batu Gunting Kertas lawan bot" },
      { cmd: ".code2vid <kode_js>", desc: "Konversi kode JavaScript jadi video animasi typing (alias .js2vid)" },
      { cmd: ".ping", desc: "Cek kecepatan respon & latensi bot" },
      { cmd: ".runtime", desc: "Cek uptime server & pemakaian RAM" },
      { cmd: ".owner", desc: "Kirim kartu kontak Owner" },
      { cmd: ".qr <teks>", desc: "Buat gambar QR Code" },
      { cmd: ".short <url>", desc: "Perpendek URL via TinyURL" },
      { cmd: ".ssweb <url>", desc: "Screenshot tampilan website" },
      { cmd: ".calc <rumus>", desc: "Kalkulator matematika" },
      { cmd: ".pass [panjang]", desc: "Generator password acak kuat" },
    ],
  },
  {
    id: "submenu_music",
    title: "🎵 Music & Audio",
    desc: "Lirik lagu, TTS Voice Note, MP3 Extractor & Efek Audio",
    commands: MUSIC50_COMMANDS.map((c) => ({ cmd: c, name: c, desc: "Music & Audio Studio" })),
  },
  {
    id: "submenu_dev",
    title: "🌐 Developer & Code",
    desc: "GitHub, NPM, DNS Lookup, IP Info, Base64 & Hash",
    commands: [
      { cmd: ".github <username>", desc: "Cek profil GitHub user" },
      { cmd: ".ghrepo <query>", desc: "Cari repository GitHub populer" },
      { cmd: ".npm <paket>", desc: "Cek versi & info paket NPM" },
      { cmd: ".dns <domain> [type]", desc: "Cek DNS record (A/MX/TXT/NS)" },
      { cmd: ".ipinfo <ip>", desc: "Lacak lokasi & ISP alamat IP" },
      { cmd: ".base64 <enc|dec> <teks>", desc: "Encode atau decode Base64" },
      { cmd: ".hash <teks>", desc: "Hash generator MD5 & SHA-256" },
    ],
  },
  {
    id: "submenu_group",
    title: "👥 Group Management",
    desc: "Kelola grup, tagall, hidetag, kick, promote & demote",
    commands: GROUP50_COMMANDS.map((c) => ({ cmd: c, name: c, desc: "Fitur grup & moderasi" })),
  },
  {
    id: "submenu_owner",
    title: "👑 Owner & Security",
    desc: "Kontrol sistem, keamanan & ekonomi (Siap diisi 50 CMD)",
    commands: OWNER50_COMMANDS.map((c) => ({ cmd: c, name: c, desc: "Owner & Konfigurasi Bot" })),
  },
];

function getMediaContext(msg, normalized) {
  const m = normalized || {};
  const ctx = m.extendedTextMessage?.contextInfo || m.imageMessage?.contextInfo || m.videoMessage?.contextInfo;
  const quoted = ctx?.quotedMessage ? normalizeMessageContent(ctx.quotedMessage) : null;

  const wrapQuoted = (qMsg) => ({
    key: {
      remoteJid: msg.key.remoteJid,
      id: ctx?.stanzaId,
      participant: ctx?.participant,
    },
    message: qMsg,
  });

  if (m.imageMessage) return { type: "image", target: { key: msg.key, message: m } };
  if (m.videoMessage) return { type: "video", target: { key: msg.key, message: m } };
  if (m.audioMessage) return { type: "audio", target: { key: msg.key, message: m } };
  if (m.stickerMessage) return { type: "sticker", target: { key: msg.key, message: m } };

  if (quoted?.imageMessage) return { type: "image", target: wrapQuoted(quoted) };
  if (quoted?.videoMessage) return { type: "video", target: wrapQuoted(quoted) };
  if (quoted?.audioMessage) return { type: "audio", target: wrapQuoted(quoted) };
  if (quoted?.stickerMessage) return { type: "sticker", target: wrapQuoted(quoted) };

  return null;
}

function getQuotedAudio(msg, normalized) {
  const ctx =
    normalized?.extendedTextMessage?.contextInfo ||
    normalized?.imageMessage?.contextInfo ||
    normalized?.videoMessage?.contextInfo;
  const quoted = ctx?.quotedMessage ? normalizeMessageContent(ctx.quotedMessage) : null;
  if (quoted?.audioMessage) {
    return {
      key: {
        remoteJid: msg.key.remoteJid,
        id: ctx?.stanzaId,
        participant: ctx?.participant,
      },
      message: quoted,
    };
  }
  return null;
}

function formatDuration(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${h}j ${m}m ${s}d`;
}

export async function handleCommand(sock, msg, normalized, rawBody, trackSentId) {
  const jid = msg.key.remoteJid;
  const sender = msg.key.participant || msg.key.remoteJid;
  const isGroup = jid.endsWith("@g.us");
  const pushName = msg.pushName || "Kak";

  const send = async (content, opts = { quoted: msg }) => {
    const sent = await sock.sendMessage(jid, content, opts);
    if (sent?.key?.id && trackSentId) trackSentId(sent.key.id);
    return sent;
  };
  const reply = (txt) => send({ text: txt });

  // Cek jawaban game aktif terlebih dahulu
  const game = activeGames.get(jid);
  if (game && !rawBody.startsWith(config.prefix)) {
    const answer = rawBody.trim().toLowerCase();
    if (answer === game.answer.toLowerCase()) {
      activeGames.delete(jid);
      await send({
        text: `🎉 *BENAR!* Jawaban dari @${sender.split("@")[0]} tepat: *${game.answer}*`,
        mentions: [sender],
      });
      return;
    }
  }

  if (!rawBody.startsWith(config.prefix)) {
    if (await checkGames50Answer(jid, sender, rawBody, send)) return;
    return;
  }

  const withoutPrefix = rawBody.slice(config.prefix.length).trim();
  const [cmdRaw, ...args] = withoutPrefix.split(/\s+/);
  const cmd = (cmdRaw || "").toLowerCase();
  const text = args.join(" ").trim();

  const cmdStart = Date.now();
  let cmdFailed = false;

  recordCommand(cmd);
  const __tPolicy = checkTenantCommandPolicy(cmd);
  if (!__tPolicy.allowed) { await reply(__tPolicy.reason).catch(() => {}); return; }

  // Pengecekan usage & authorize ke web (internal API) untuk mode tenant/orchestrator.
  const __usage = await checkTenantUsage({
    tenantId: process.env.TENANT_ID || "",
    groupJid: jid.endsWith("@g.us") ? jid : undefined,
    commandCategory: categorizeCommand(cmd),
  });
  if (!__usage.allowed) {
    await reply(__usage.reason || "⚠️ Perintah ini tidak dapat dijalankan saat ini.").catch(() => {});
    return;
  }

  const __cfg = loadBotConfig();

  const __runSafeCmd = async (tag, isHeavy, fn) => {
    try {
      return isHeavy ? await heavyQueue.run(fn) : await fn();
    } catch (err) {
      recordError();
      logProd("ERROR", `CMD:${cmd || tag}`, err?.stack || err?.message || err);
      notifyOwnerAlert(sock, __cfg, `CMD:${cmd || tag}`, err);
      await reply(`⚠️ Gagal memproses perintah *.${cmd}*: ${formatFriendlyError(err)}`).catch(() => {});
      return true;
    }
  };

  const __senderNum = String(sender || "").split("@")[0].split(":")[0].replace(/[^0-9]/g, "");
  const __botNum = String(sock.user?.id || "").split("@")[0].split(":")[0].replace(/[^0-9]/g, "");
  const { isOwner: __isOwner, isPremium: __isPremium, isBanned: __isBanned } = getRoleFlags(__senderNum, __botNum, msg?.key?.fromMe, __cfg);
  if (__cfg.mode === "self" && !__isOwner) return;
  if (__isBanned) return;
  if (!__isPremium && __senderNum) {
    const __now = Date.now();
    const __prev = __cooldowns.get(__senderNum) || 0;
    if (__now - __prev < 1500) return;
    __cooldowns.set(__senderNum, __now);
    if (__cooldowns.size > 500) __cooldowns.clear();
  }

  if (__cfg.maintenance && !__isOwner) {
    await reply(__cfg.maintenanceMsg || "⚠️ Bot sedang maintenance sebentar cuy!");
    return;
  }
  if (__cfg.autoRead && msg?.key) sock.readMessages([msg.key]).catch(() => {});
  if (__cfg.autoTyping && jid) sock.sendPresenceUpdate("composing", jid).catch(() => {});
  if (__cfg.autoRecord && jid) sock.sendPresenceUpdate("recording", jid).catch(() => {});

  const FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  const BARS = ["▱▱▱▱", "▰▱▱▱", "▰▰▱▱", "▰▰▰▱", "▰▰▰▰"];
  let spinIdx = 0;
  let loadingMsg = null;
  let spinTimer = null;
  if (cmd && cmd !== "menu" && cmd !== "help" && !cmd.startsWith("submenu_")) {
    loadingMsg = await send({ text: `${FRAMES[0]} *Memproses* \`${config.prefix}${cmd}\`...\n${BARS[0]}` }).catch(() => null);
    if (loadingMsg?.key) {
      spinTimer = setInterval(() => {
        spinIdx++;
        const f = FRAMES[spinIdx % FRAMES.length];
        const b = BARS[spinIdx % BARS.length];
        sock.sendMessage(jid, { text: `${f} *Memproses* \`${config.prefix}${cmd}\`...\n${b}`, edit: loadingMsg.key }).catch(() => {});
      }, 450);
    }
  }
  try {
    // ════════════════════════════════════════════════════════════════
    // 0. MENU UTAMA & SUBMENU BUTTON
    // ════════════════════════════════════════════════════════════════
                if (cmd === "code2vid" || cmd === "js2vid" || cmd === "codevid") {
      const rawAfterPrefix = rawBody.slice(config.prefix.length).trimStart();
      const inlineCode = rawAfterPrefix.replace(/^(code2vid|js2vid|codevid)\b[ \t]*\n?/i, "");
      const qMsg = normalized?.extendedTextMessage?.contextInfo?.quotedMessage;
      const quotedText = qMsg?.conversation || qMsg?.extendedTextMessage?.text || qMsg?.imageMessage?.caption || qMsg?.videoMessage?.caption || "";
      const codeInput = (inlineCode.trim() ? inlineCode : quotedText).trim();
      if (!codeInput) {
        return reply(
          `🎬 *JS Code to Video Renderer*\n\nKirim atau reply pesan berisi kode JS (Canvas 2D).\n\n*Contoh:*\n${config.prefix}code2vid const width = 640, height = 640, fps = 24, duration = 3;\nfunction draw(ctx, t, frame, fps, W, H) {\n  ctx.fillStyle = "#0f172a";\n  ctx.fillRect(0, 0, W, H);\n  ctx.fillStyle = "#38bdf8";\n  ctx.beginPath();\n  ctx.arc(W/2 + Math.cos(t*TWO_PI)*150, H/2, 40, 0, TWO_PI);\n  ctx.fill();\n}`
        );
      }
      await send({ react: { text: "🎬", key: msg.key } });
      try {
        const res = await codeToVideo(codeInput);
        await send({
          video: res.buffer,
          mimetype: "video/mp4",
          caption: `🎬 *JS Rendered to Video*\n📐 ${res.width}x${res.height} • 🎞️ ${res.fps}fps • ⏱️ ${res.duration}s`,
        });
      } catch (err) {
        await reply(`❌ *Gagal Render JS:*\n_${err.message}_`).catch(() => {});
      }
      return;
    }

        if (cmd === "waktu" || cmd === "jam" || cmd === "worldclock") {
      const now = new Date();
      const fmt = (tz) => new Intl.DateTimeFormat("id-ID", {
        timeZone: tz, weekday: "short", day: "2-digit", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
      }).format(now);
      return reply(
        `🕒 *Jam Dunia Real-Time*\n\n` +
        `🇮🇩 *WIB (Jakarta)* : ${fmt("Asia/Jakarta")}\n` +
        `🇮🇩 *WITA (Makassar)* : ${fmt("Asia/Makassar")}\n` +
        `🇮🇩 *WIT (Jayapura)* : ${fmt("Asia/Jayapura")}\n` +
        `🇸🇦 *Makkah* : ${fmt("Asia/Riyadh")}\n` +
        `🇯🇵 *Tokyo* : ${fmt("Asia/Tokyo")}\n` +
        `🇬🇧 *London* : ${fmt("Europe/London")}\n` +
        `🌐 *UTC* : ${fmt("UTC")}`
      );
    }

    if (cmd === "acak" || cmd === "random" || cmd === "pilih") {
      if (!text) return reply(`🎲 Contoh:\n• *${config.prefix}acak 1-100*\n• *${config.prefix}acak bakso, mie ayam, sate*`);
      const rangeM = text.match(/^(\d+)\s*[-\s]\s*(\d+)$/);
      if (rangeM) {
        const a = parseInt(rangeM[1], 10), b = parseInt(rangeM[2], 10);
        const min = Math.min(a, b), max = Math.max(a, b);
        const val = crypto.randomInt(min, max + 1);
        return reply(`🎲 *Angka Acak (${min} - ${max}):* *${val}*`);
      }
      const items = text.split(",").map(s => s.trim()).filter(Boolean);
      if (items.length < 2) return reply("❌ Masukkan minimal 2 pilihan dipisahkan koma, atau rentang angka (misal *1-100*).");
      const pick = items[crypto.randomInt(0, items.length)];
      return reply(`🎯 *Pilihan Acak:*\n👉 *${pick}*`);
    }

    if (cmd === "whois" || cmd === "rdap") {
      if (!text) return reply(`🌐 Contoh: *${config.prefix}whois google.com*`);
      const dom = text.replace(/^https?:\/\//i, "").split("/")[0].trim().toLowerCase();
      const r = await fetch(`https://rdap.org/domain/${encodeURIComponent(dom)}`, { headers: { "User-Agent": "ArabssBot-MD/1.0" } });
      if (!r.ok) return reply(`❌ Data RDAP tidak ditemukan untuk *${dom}* (HTTP ${r.status}).`);
      const d = await r.json();
      const getEv = (t) => (d.events || []).find(e => e.eventAction === t)?.eventDate?.slice(0, 10) || "-";
      const ns = (d.nameservers || []).map(n => n.ldhName).filter(Boolean).slice(0, 4).join(", ") || "-";
      const status = (d.status || []).slice(0, 3).join(", ") || "-";
      return reply(
        `🌐 *RDAP / WHOIS: ${d.ldhName || dom}*\n` +
        `📌 *Status:* ${status}\n` +
        `📅 *Dibuat:* ${getEv("registration")}\n` +
        `⏳ *Expired:* ${getEv("expiration")}\n` +
        `🖥️ *Nameserver:* ${ns}`
      );
    }

    if (cmd === "libur") {
      const yr = parseInt(text, 10) || new Date().getFullYear();
      const r = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${yr}/ID`);
      if (!r.ok) return reply(`❌ Gagal mengambil data libur tahun ${yr}.`);
      const list = await r.json();
      if (!Array.isArray(list) || !list.length) return reply(`❌ Tidak ada data libur untuk tahun ${yr}.`);
      const lines = list.slice(0, 20).map(h => `• *${h.date}* — ${h.localName || h.name}`).join("\n");
      return reply(`📅 *Hari Libur Nasional Indonesia ${yr}*\n\n${lines}`);
    }

    if (cmd === "lokasi" || cmd === "koordinat" || cmd === "maps") {
      if (!text) return reply(`📍 Contoh: *${config.prefix}lokasi Monas Jakarta*`);
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(text)}`, {
        headers: { "User-Agent": "ArabssBot-MD/1.0" }
      });
      if (!r.ok) return reply(`❌ Gagal mencari lokasi (HTTP ${r.status}).`);
      const arr = await r.json();
      if (!arr.length) return reply(`❌ Lokasi *${text}* tidak ditemukan.`);
      const p = arr[0];
      return reply(
        `📍 *Hasil Pencarian Lokasi*\n` +
        `🏠 *Nama:* ${p.display_name}\n` +
        `🌐 *Koordinat:* \`${p.lat}, ${p.lon}\`\n` +
        `🗺️ *Maps:* https://maps.google.com/?q=${p.lat},${p.lon}`
      );
    }

    if (cmd === "cekusia" || cmd === "umur" || cmd === "ultah") {
      const m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (!m) return reply(`🎂 Format: *${config.prefix}cekusia YYYY-MM-DD*\nContoh: *${config.prefix}cekusia 2005-08-17*`);
      const dob = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      const now = new Date();
      if (isNaN(dob.getTime()) || dob > now) return reply("❌ Tanggal lahir tidak valid.");
      let y = now.getFullYear() - dob.getFullYear(), mo = now.getMonth() - dob.getMonth(), d = now.getDate() - dob.getDate();
      if (d < 0) { mo--; d += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
      if (mo < 0) { y--; mo += 12; }
      let nextBday = new Date(now.getFullYear(), dob.getMonth(), dob.getDate());
      if (nextBday < new Date(now.getFullYear(), now.getMonth(), now.getDate())) nextBday.setFullYear(now.getFullYear() + 1);
      const diffDays = Math.ceil((nextBday - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
      const hari = new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(dob);
      const mmdd = (dob.getMonth() + 1) * 100 + dob.getDate();
      const zodiak = [[120,"Capricorn"],[218,"Aquarius"],[320,"Pisces"],[420,"Aries"],[521,"Taurus"],[621,"Gemini"],[722,"Cancer"],[823,"Leo"],[923,"Virgo"],[1023,"Libra"],[1122,"Scorpio"],[1222,"Sagitarius"],[1231,"Capricorn"]].find(([c]) => mmdd <= c)[1];
      return reply(
        `🎂 *Info Usia & Kelahiran*\n` +
        `⏳ *Umur:* ${y} tahun, ${mo} bulan, ${d} hari\n` +
        `📆 *Hari Lahir:* ${hari}\n` +
        `♈ *Zodiak:* ${zodiak}\n` +
        `🎉 *Ultah Berikutnya:* ${diffDays === 0 ? "Hari ini! 🥳" : `${diffDays} hari lagi`}`
      );
    }

    if (cmd === "konversi" || cmd === "convert") {
      const m = text.toLowerCase().match(/^(-?[\d.]+)\s*([a-z]+)\s+(?:ke|to)\s+([a-z]+)$/);
      if (!m) return reply(`📏 Contoh: *${config.prefix}konversi 10 km ke m*\nSatuan: km, m, cm, mm, mil | kg, g, mg, lb | c, f, k`);
      const val = parseFloat(m[1]), from = m[2], to = m[3];
      const len = { mm: 0.001, cm: 0.01, m: 1, km: 1000, mil: 1609.344 };
      const mass = { mg: 0.001, g: 1, kg: 1000, lb: 453.592 };
      let out = null;
      if (len[from] && len[to]) out = (val * len[from]) / len[to];
      else if (mass[from] && mass[to]) out = (val * mass[from]) / mass[to];
      else if (["c","f","k"].includes(from) && ["c","f","k"].includes(to)) {
        const c = from === "c" ? val : from === "f" ? (val - 32) * 5 / 9 : val - 273.15;
        out = to === "c" ? c : to === "f" ? c * 9 / 5 + 32 : c + 273.15;
      }
      if (out === null || !Number.isFinite(out)) return reply("❌ Satuan tidak cocok atau tidak didukung.");
      return reply(`📏 *Konversi Satuan*\n${val} ${from} = *${Number(out.toFixed(4))} ${to}*`);
    }

    if (cmd === "morse") {
      const MORSE = { A:".-",B:"-...",C:"-.-.",D:"-..",E:".",F:"..-.",G:"--.",H:"....",I:"..",J:".---",K:"-.-",L:".-..",M:"--",N:"-.",O:"---",P:".--.",Q:"--.-",R:".-.",S:"...",T:"-",U:"..-",V:"...-",W:".--",X:"-..-",Y:"-.--",Z:"--..",0:"-----",1:".----",2:"..---",3:"...--",4:"....-",5:".....",6:"-....",7:"--...",8:"---..",9:"----." };
      const REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
      const mode = (args[0] || "").toLowerCase();
      const payload = args.slice(1).join(" ").trim();
      if (!["enc", "encode", "dec", "decode"].includes(mode) || !payload) {
        return reply(`📡 Contoh:\n• *${config.prefix}morse enc HALO*\n• *${config.prefix}morse dec .... .- .-.. ---*`);
      }
      const out = (mode === "enc" || mode === "encode")
        ? payload.toUpperCase().split("").map(c => c === " " ? "/" : (MORSE[c] || c)).join(" ")
        : payload.split(" ").map(c => c === "/" ? " " : (REV[c] || c)).join("");
      return reply(`📡 *Sandi Morse*\n\`${out}\``);
    }

    if (cmd === "terbilang") {
      const n = Number(text.replace(/[^0-9]/g, ""));
      if (!text || !Number.isFinite(n) || n > 999999999999) return reply(`🔢 Contoh: *${config.prefix}terbilang 1500000*`);
      const satuan = ["","satu","dua","tiga","empat","lima","enam","tujuh","delapan","sembilan","sepuluh","sebelas"];
      const tb = (x) => {
        if (x < 12) return satuan[x];
        if (x < 20) return tb(x - 10) + " belas";
        if (x < 100) return tb(Math.floor(x / 10)) + " puluh " + tb(x % 10);
        if (x < 200) return "seratus " + tb(x - 100);
        if (x < 1000) return tb(Math.floor(x / 100)) + " ratus " + tb(x % 100);
        if (x < 2000) return "seribu " + tb(x - 1000);
        if (x < 1e6) return tb(Math.floor(x / 1e3)) + " ribu " + tb(x % 1e3);
        if (x < 1e9) return tb(Math.floor(x / 1e6)) + " juta " + tb(x % 1e6);
        return tb(Math.floor(x / 1e9)) + " miliar " + tb(x % 1e9);
      };
      const hasil = (n === 0 ? "nol" : tb(n)).replace(/\s+/g, " ").trim();
      return reply(`🔢 *Terbilang (${n.toLocaleString("id-ID")}):*\n_${hasil}_`);
    }

    if (cmd === "suit") {
      const pick = text.toLowerCase();
      const opts = ["batu", "gunting", "kertas"];
      if (!opts.includes(pick)) return reply(`✊✌️✋ Contoh: *${config.prefix}suit batu*`);
      const bot = opts[crypto.randomInt(0, 3)];
      const win = (pick === "batu" && bot === "gunting") || (pick === "gunting" && bot === "kertas") || (pick === "kertas" && bot === "batu");
      const status = pick === bot ? "🤝 *SERI!*" : (win ? "🎉 *KAMU MENANG!*" : "💀 *BOT MENANG!*");
      return reply(`✊✌️✋ *Suit*\n👤 Kamu: *${pick}*\n🤖 Bot: *${bot}*\n\n${status}`);
    }




    if (await __runSafeCmd("downloader", typeof DOWNLOADER_COMMANDS !== "undefined" && DOWNLOADER_COMMANDS.includes(cmd), () => handleDownloaderCommand({ cmd, text, send, reply, config }))) return;

    if (await __runSafeCmd("tools50", false, () => handleTools50Command({ cmd, text, args, reply, config }))) return;

    if (await __runSafeCmd("media50", false, () => handleMedia50Command({ cmd, msg, normalized, getMedia: getMediaContext, send, reply, config }))) return;

    if (await __runSafeCmd("games50", false, () => handleGames50Command({ cmd, text, jid, sender, pushName, send, reply, config }))) return;

    if (await __runSafeCmd("dev50", false, () => handleDev50Command({ cmd, text, args, rawBody, reply, config }))) return;
    if (await __runSafeCmd("ai50", false, () => handleAi50Command({ sock, msg, cmd, args, text, jid, reply }))) return;
    if (await __runSafeCmd("search50", false, () => handleSearch50Command({ sock, msg, cmd, args, text, jid, reply }))) return;
    if (await __runSafeCmd("music50", false, () => handleMusic50Command({ sock, msg, cmd, args, text, jid, reply }))) return;
    if (await __runSafeCmd("group50", false, () => handleGroup50Command({ sock, msg, cmd, args, text, jid, sender, reply }))) return;
    if (await __runSafeCmd("owner50", false, () => handleOwner50Command({ sock, msg, cmd, args, text, jid, sender, reply }))) return;

    if (cmd === "menu" || cmd === "help") {
      const totalCmds = MENU_CATEGORIES.reduce((acc, c) => acc + c.commands.length, 0);
      const ramMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(0);
      const greeting = getWibGreeting();
      const catSummary = MENU_CATEGORIES.map(
        (c) => `│ ⟡ *${c.title}*  \`[${String(c.commands.length).padStart(2, "0")}]\``
      ).join("\n");

      const menuBody =
        `❖ ── ✦ ── ❖ ── ✦ ── ❖\n` +
        `    ⚡ *ᴀʀᴀʙssʙᴏᴛ ᴍᴅ* ⚡\n` +
        `  _Next-Gen Automation System_\n` +
        `❖ ── ✦ ── ❖ ── ✦ ── ❖\n\n` +
        `*${greeting}*, *${pushName}*\n` +
        `> 💻 \`Fullstack Developer\`\n\n` +
        `⟣ *sʏsᴛᴇᴍ ᴛᴇʟᴇᴍᴇᴛʀʏ*\n` +
        `⸽ 🟢 *Status*   : \`ONLINE\`\n` +
        `⸽ 🧠 *Memory*   : \`${ramMb} MB\`\n` +
        `⸽ ⏳ *Uptime*   : \`${formatDuration(process.uptime())}\`\n` +
        `⸽ ⚙️ *Prefix*   : \`[ ${config.prefix} ]\`\n` +
        `⸽ 📦 *Modules*  : \`${totalCmds} Active\`\n\n` +
        `⟣ *ᴄᴏᴍᴍᴀɴᴅ ᴅɪʀᴇᴄᴛᴏʀʏ*\n` +
        `╭───────────────────\n` +
        `${catSummary}\n` +
        `╰───────────────────\n\n` +
        `👇 _Ketuk tombol *📂 BUKA DAFTAR MENU* di bawah untuk menjelajah._`;

      await sendButtonMenu(
        sock,
        jid,
        {
          title: `⚡ ᴀʀᴀʙssʙᴏᴛ ᴍᴅ`,
          body: menuBody,
          footer: `◈ ArabssBot MD • Crafted by Arabss Official`,
          buttons: MENU_CATEGORIES.map((cat) => ({
            id: `${config.prefix}${cat.id}`,
            text: cat.title,
            desc: cat.desc,
          })),
        },
        msg,
        trackSentId
      );
      return;
    }

    const pageMatch = cmd.match(/^(submenu_[a-z]+)(?:_p(\d+))?$/);
    const matchedCat = pageMatch ? MENU_CATEGORIES.find((c) => c.id === pageMatch[1]) : null;
    if (matchedCat) {
      const page = Math.max(1, parseInt(pageMatch[2] || "1", 10));
      const perPage = 15;
      const totalPages = Math.max(1, Math.ceil(matchedCat.commands.length / perPage));
      const safePage = Math.min(page, totalPages);
      const slice = matchedCat.commands.slice((safePage - 1) * perPage, safePage * perPage);

      const listText = slice
        .map((c, i) => `│ ⟡ \`[${String((safePage - 1) * perPage + i + 1).padStart(2, "0")}]\` *${c.cmd}*\n│    ↳ _${c.desc}_`)
        .join("\n");

      const subBody =
        `❖ ── ✦ ── ❖ ── ✦ ── ❖\n` +
        `   *${matchedCat.title}* (Hal ${safePage}/${totalPages})\n` +
        `❖ ── ✦ ── ❖ ── ✦ ── ❖\n\n` +
        `⟣ *ᴅᴀғᴛᴀʀ ᴘᴇʀɪɴᴛᴀʜ* (${matchedCat.commands.length} ᴀᴋᴛɪғ)\n` +
        `╭───────────────────\n` +
        `${listText}\n` +
        `╰───────────────────\n\n` +
        `> 💡 _Ketik command di atas atau ketuk tombol di bawah._`;

      const navButtons = [];
      if (safePage > 1) navButtons.push({ id: `${config.prefix}${matchedCat.id}_p${safePage - 1}`, text: "⬅️ Prev" });
      if (safePage < totalPages) navButtons.push({ id: `${config.prefix}${matchedCat.id}_p${safePage + 1}`, text: "➡️ Next" });
      if (navButtons.length < 2 && slice[0]) {
        const base = slice[0].cmd.split(" ")[0];
        navButtons.push({ id: base, text: `▶ ${base}` });
      }
      navButtons.push({ id: `${config.prefix}menu`, text: "🏠 Menu Utama" });

      await sendButtonMenu(
        sock,
        jid,
        {
          title: matchedCat.title,
          body: subBody,
          footer: `◈ ArabssBot MD • Crafted by Arabss Official`,
          buttons: navButtons.slice(0, 3),
        },
        msg,
        trackSentId
      );
      return;
    }

    // ════════════════════════════════════════════════════════════════
    // 1. STICKER & MEDIA (8 COMMAND)
    // ════════════════════════════════════════════════════════════════
    if (cmd === "sticker" || cmd === "s") {
      if (!(await checkFfmpeg())) return reply("❌ FFmpeg belum terpasang! Jalankan `pkg install ffmpeg` di Termux.");
      const media = getMediaContext(msg, normalized);
      if (!media || (media.type !== "image" && media.type !== "video")) {
        return reply("📸 Kirim atau reply *gambar/video* dengan caption *.sticker*");
      }
      await reply("⏳ Sedang membuat stiker...");
      const buf = await downloadMediaMessage(media.target, "buffer", {});
      const webp =
        media.type === "video"
          ? await videoToWebpSticker(buf, config.stickerPack, config.stickerAuthor)
          : await imageToWebpSticker(buf, config.stickerPack, config.stickerAuthor);
      await send({ sticker: webp });
      return;
    }

    if (cmd === "stickeraudio" || cmd === "sa") {
      if (!(await checkFfmpeg())) return reply("❌ FFmpeg belum terpasang! Jalankan `pkg install ffmpeg` di Termux.");
      const media = getMediaContext(msg, normalized);
      const quotedAudio = getQuotedAudio(msg, normalized);

      if (!media || (media.type !== "video" && media.type !== "image")) {
        return reply(
          "🔊 Kirim *video bersuara* dengan caption *.stickeraudio*, atau kirim *gambar* sambil me-reply *audio/voice note*!"
        );
      }
      await reply("⏳ Merender Native Sound Sticker (WebP + Opus)...");
      const visualBuffer = await downloadMediaMessage(media.target, "buffer", {});
      const audioBuffer = quotedAudio ? await downloadMediaMessage(quotedAudio, "buffer", {}) : null;

      const res = await createAndSendSoundSticker(
        sock,
        jid,
        {
          visualBuffer,
          isVideo: media.type === "video",
          audioBuffer,
          packname: config.stickerPack,
          author: config.stickerAuthor,
        },
        msg,
        trackSentId
      );
      if (res.mode === "sticker-plus-audio-fallback") {
        await reply(`ℹ️ Mode kompatibilitas aktif (${res.durationSec}s).`);
      }
      return;
    }

    if (cmd === "toimg") {
      if (!(await checkFfmpeg())) return reply("❌ FFmpeg belum terpasang!");
      const media = getMediaContext(msg, normalized);
      if (!media || media.type !== "sticker") return reply("🩹 Reply *stiker* dengan *.toimg*");
      const buf = await downloadMediaMessage(media.target, "buffer", {});
      const png = await webpToPng(buf);
      await send({ image: png, caption: "✅ Stiker berhasil diubah ke PNG." });
      return;
    }

    if (cmd === "tomp3") {
      if (!(await checkFfmpeg())) return reply("❌ FFmpeg belum terpasang!");
      const media = getMediaContext(msg, normalized);
      if (!media || media.type !== "video") return reply("🎬 Reply *video* dengan *.tomp3*");
      const buf = await downloadMediaMessage(media.target, "buffer", {});
      const mp3 = await convertAudioEffect(buf, null, false);
      await send({ audio: mp3, mimetype: "audio/mpeg" });
      return;
    }

    if (cmd === "tovn") {
      if (!(await checkFfmpeg())) return reply("❌ FFmpeg belum terpasang!");
      const media = getMediaContext(msg, normalized);
      if (!media || (media.type !== "audio" && media.type !== "video")) {
        return reply("🎤 Reply *audio/video* dengan *.tovn*");
      }
      const buf = await downloadMediaMessage(media.target, "buffer", {});
      const ogg = await convertAudioEffect(buf, null, true);
      await send({ audio: ogg, mimetype: "audio/ogg; codecs=opus", ptt: true });
      return;
    }

    if (cmd === "bass") {
      if (!(await checkFfmpeg())) return reply("❌ FFmpeg belum terpasang!");
      const media = getMediaContext(msg, normalized);
      if (!media || (media.type !== "audio" && media.type !== "video")) return reply("🔊 Reply *audio* dengan *.bass*");
      const buf = await downloadMediaMessage(media.target, "buffer", {});
      const mp3 = await convertAudioEffect(buf, "bass=g=12:f=110:w=0.6", false);
      await send({ audio: mp3, mimetype: "audio/mpeg" });
      return;
    }

    if (cmd === "nightcore") {
      if (!(await checkFfmpeg())) return reply("❌ FFmpeg belum terpasang!");
      const media = getMediaContext(msg, normalized);
      if (!media || (media.type !== "audio" && media.type !== "video")) return reply("⚡ Reply *audio* dengan *.nightcore*");
      const buf = await downloadMediaMessage(media.target, "buffer", {});
      const mp3 = await convertAudioEffect(buf, "asetrate=44100*1.25,aresample=44100,atempo=1.0", false);
      await send({ audio: mp3, mimetype: "audio/mpeg" });
      return;
    }

    if (cmd === "qc") {
      if (!text) return reply("💬 Contoh: *.qc Halo dunia!*");
      const avatar = await sock.profilePictureUrl(sender, "image").catch(
        () => "https://avatars.githubusercontent.com/u/9919?v=4"
      );
      const uname = pushName.toLowerCase().replace(/[^a-z0-9_]/g, "_") || "user";
      const tweetUrl = `https://api.siputzx.my.id/api/canvas/tweet?displayName=${encodeURIComponent(
        pushName
      )}&username=${encodeURIComponent(uname)}&comment=${encodeURIComponent(
        text
      )}&avatar=${encodeURIComponent(avatar)}&verified=true&theme=dark`;
      const iqcUrl = `https://nvlgroup.my.id/maker/iqc?text=${encodeURIComponent(
        text
      )}&user=${encodeURIComponent(pushName)}&jam=${encodeURIComponent(
        new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
      )}&profile_url=${encodeURIComponent(avatar)}`;

      let imgBuf;
      try {
        imgBuf = await fetchBuffer(tweetUrl);
      } catch {
        imgBuf = await fetchBuffer(iqcUrl);
      }
      if (await checkFfmpeg()) {
        const webp = await imageToWebpSticker(imgBuf, config.stickerPack, config.stickerAuthor);
        await send({ sticker: webp });
      } else {
        await send({ image: imgBuf, caption: text });
      }
      return;
    }

    // ════════════════════════════════════════════════════════════════
    // 2. ISLAMI & AL-QUR'AN (6 COMMAND)
    // ════════════════════════════════════════════════════════════════
    if (cmd === "quran") {
      const ref = text || "1:1";
      const [ar, id] = await Promise.all([
        fetchJson(`https://api.alquran.cloud/v1/ayah/${encodeURIComponent(ref)}`),
        fetchJson(`https://api.alquran.cloud/v1/ayah/${encodeURIComponent(ref)}/id.indonesian`),
      ]);
      const d = ar.data;
      return reply(
        `📖 *QS. ${d.surah.englishName} (${d.surah.number}:${d.numberInSurah})*\n\n${d.text}\n\n_${id.data.text}_`
      );
    }

    if (cmd === "surah") {
      const num = parseInt(text || "1", 10);
      if (Number.isNaN(num) || num < 1 || num > 114) return reply("📖 Masukkan nomor surah 1–114. Contoh: *.surah 36*");
      const res = await fetchJson(`https://api.alquran.cloud/v1/surah/${num}`);
      const s = res.data;
      return reply(
        `📘 *Surah ke-${s.number}: ${s.englishName} (${s.name})*\n` +
          `• Arti: ${s.englishNameTranslation}\n` +
          `• Jumlah Ayat: ${s.numberOfAyahs}\n` +
          `• Diturunkan di: ${s.revelationType}`
      );
    }

    if (cmd === "jadwalsholat") {
      const kota = text || "jakarta";
      const cari = await fetchJson(`https://api.myquran.com/v2/sholat/kota/cari/${encodeURIComponent(kota)}`);
      if (!cari.data?.length) return reply(`❌ Kota "${kota}" tidak ditemukan.`);
      const k = cari.data[0];
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const dd = String(now.getDate()).padStart(2, "0");
      const jd = await fetchJson(`https://api.myquran.com/v2/sholat/jadwal/${k.id}/${yyyy}/${mm}/${dd}`);
      const w = jd.data.jadwal;
      return reply(
        `🕌 *Jadwal Sholat — ${jd.data.lokasi}*\n📅 ${w.tanggal}\n\n` +
          `• Imsak: ${w.imsak}\n• Subuh: ${w.subuh}\n• Dzuhur: ${w.dzuhur}\n` +
          `• Ashar: ${w.ashar}\n• Maghrib: ${w.maghrib}\n• Isya: ${w.isya}`
      );
    }

    if (cmd === "asmaulhusna") {
      const no = parseInt(text || String(Math.floor(Math.random() * 99) + 1), 10);
      const res = await fetchJson(`https://api.myquran.com/v2/husna/${no}`);
      const d = res.data;
      return reply(`✨ *Asmaul Husna #${d.id}*\n\n${d.arab}\n*${d.latin}*\nArtinya: _${d.indo}_`);
    }

    if (cmd === "doa") {
      const res = await fetchJson("https://api.myquran.com/v2/doa/acak");
      const d = res.data;
      return reply(`🤲 *${d.judul}*\n\n${d.arab}\n\n_${d.indo}_\n(${d.source})`);
    }

    if (cmd === "ayatacak") {
      const randomAyah = Math.floor(Math.random() * 6236) + 1;
      const [ar, id] = await Promise.all([
        fetchJson(`https://api.alquran.cloud/v1/ayah/${randomAyah}`),
        fetchJson(`https://api.alquran.cloud/v1/ayah/${randomAyah}/id.indonesian`),
      ]);
      const d = ar.data;
      return reply(
        `📖 *QS. ${d.surah.englishName} (${d.surah.number}:${d.numberInSurah})*\n\n${d.text}\n\n_${id.data.text}_`
      );
    }

    // ════════════════════════════════════════════════════════════════
    // 3. INFO, CUACA & SEARCH (8 COMMAND)
    // ════════════════════════════════════════════════════════════════
    if (cmd === "cuaca") {
      const city = text || "Jakarta";
      const w = await fetchJson(`https://wttr.in/${encodeURIComponent(city)}?format=j1`);
      const cur = w.current_condition?.[0];
      const area = w.nearest_area?.[0];
      if (!cur) return reply("❌ Data cuaca tidak ditemukan.");
      return reply(
        `🌤️ *Cuaca ${area?.areaName?.[0]?.value || city}, ${area?.country?.[0]?.value || ""}*\n\n` +
          `• Kondisi: ${cur.weatherDesc?.[0]?.value}\n` +
          `• Suhu: ${cur.temp_C}°C (Terasa ${cur.FeelsLikeC}°C)\n` +
          `• Kelembapan: ${cur.humidity}%\n` +
          `• Angin: ${cur.windspeedKmph} km/jam`
      );
    }

    if (cmd === "wiki") {
      if (!text) return reply("📚 Contoh: *.wiki Indonesia*");
      const res = await fetchJson(`https://id.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(text)}`);
      return reply(`📚 *${res.title}*\n\n${res.extract}\n\n🔗 ${res.content_urls?.desktop?.page || ""}`);
    }

    if (cmd === "kb") {
      if (!text) return reply("📖 Contoh: *.kb resilience*");
      const res = await fetchJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(text)}`);
      const entry = res[0];
      const meaning = entry.meanings?.[0];
      const def = meaning?.definitions?.[0];
      return reply(
        `📖 *${entry.word}* (${meaning?.partOfSpeech || ""})\n• Arti: ${def?.definition || "-"}\n` +
          (def?.example ? `• Contoh: _"${def.example}"_` : "")
      );
    }

    if (cmd === "translate" || cmd === "tr") {
      const [lang, ...rest] = args;
      const phrase = rest.join(" ");
      if (!lang || !phrase) return reply("🌐 Contoh: *.translate en Halo apa kabar*");
      const res = await fetchJson(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(phrase)}&langpair=autodetect|${encodeURIComponent(lang)}`
      );
      return reply(`🌐 *Terjemahan (${lang})*:\n${res.responseData?.translatedText || "-"}`);
    }

    if (cmd === "github") {
      if (!text) return reply("🐙 Contoh: *.github torvalds*");
      const u = await fetchJson(`https://api.github.com/users/${encodeURIComponent(text)}`);
      return reply(
        `🐙 *GitHub: ${u.login}*\n• Nama: ${u.name || "-"}\n• Bio: ${u.bio || "-"}\n` +
          `• Repo Publik: ${u.public_repos} | Followers: ${u.followers}\n• URL: ${u.html_url}`
      );
    }

    if (cmd === "ghrepo") {
      if (!text) return reply("🔎 Contoh: *.ghrepo baileys whatsapp*");
      const res = await fetchJson(
        `https://api.github.com/search/repositories?q=${encodeURIComponent(text)}&sort=stars&per_page=3`
      );
      if (!res.items?.length) return reply("❌ Repository tidak ditemukan.");
      const list = res.items
        .map((r, i) => `${i + 1}. *${r.full_name}* ⭐ ${r.stargazers_count}\n   ${r.description || "-"}\n   ${r.html_url}`)
        .join("\n\n");
      return reply(`🔎 *Hasil Repo GitHub:*\n\n${list}`);
    }

    if (cmd === "crypto") {
      const coin = (text || "bitcoin").toLowerCase();
      const res = await fetchJson(
        `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coin)}&vs_currencies=idr,usd&include_24hr_change=true`
      );
      const c = res[coin];
      if (!c) return reply(`❌ Coin "${coin}" tidak ditemukan (coba: bitcoin, ethereum, solana).`);
      return reply(
        `🪙 *Harga ${coin.toUpperCase()}*\n• IDR: Rp ${Number(c.idr).toLocaleString("id-ID")}\n` +
          `• USD: $${Number(c.usd).toLocaleString("en-US")}\n• 24h: ${c.usd_24h_change?.toFixed(2)}%`
      );
    }

    if (cmd === "kurs") {
      const amt = parseFloat(args[0]);
      const from = (args[1] || "USD").toUpperCase();
      const to = (args[2] || "IDR").toUpperCase();
      if (Number.isNaN(amt)) return reply("💱 Contoh: *.kurs 100 USD IDR*");
      const res = await fetchJson(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`);
      const rate = res.rates?.[to];
      if (!rate) return reply(`❌ Mata uang "${to}" tidak valid.`);
      return reply(`💱 *${amt} ${from}* = *${(amt * rate).toLocaleString("id-ID", { maximumFractionDigits: 2 })} ${to}*`);
    }

    // ════════════════════════════════════════════════════════════════
    // 4. FUN, GAMES & ANIME (10 COMMAND)
    // ════════════════════════════════════════════════════════════════
    if (cmd === "anime") {
      if (!text) return reply("🎌 Contoh: *.anime Frieren*");
      try {
        const res = await fetchJson(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(text)}&limit=1`, { timeout: 8000 });
        const a = res.data?.[0];
        if (a) {
          const caption =
            `🎌 *${a.title}*\n• Skor: ⭐ ${a.score || "-"}\n• Episode: ${a.episodes || "?"} (${a.status})\n` +
            `• Sinopsis: ${(a.synopsis || "").slice(0, 250)}...`;
          if (a.images?.jpg?.image_url) await send({ image: { url: a.images.jpg.image_url }, caption });
          else await reply(caption);
          return;
        }
      } catch {
        // Fallback ke AniList GraphQL
      }

      const gql = {
        query: `query ($search: String) { Media(search: $search, type: ANIME) { title { romaji english } averageScore episodes status description(asHtml: false) coverImage { large } } }`,
        variables: { search: text },
      };
      const ani = await fetchJson("https://graphql.anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(gql),
      });
      const m = ani.data?.Media;
      if (!m) return reply("❌ Anime tidak ditemukan.");
      const cleanDesc = (m.description || "").replace(/<[^>]+>/g, "").slice(0, 250);
      const caption =
        `🎌 *${m.title?.romaji || m.title?.english}*\n` +
        `• Skor: ⭐ ${m.averageScore ? (m.averageScore / 10).toFixed(1) : "-"}\n` +
        `• Episode: ${m.episodes || "?"} (${m.status || "-"})\n` +
        `• Sinopsis: ${cleanDesc}...`;
      if (m.coverImage?.large) await send({ image: { url: m.coverImage.large }, caption });
      else await reply(caption);
      return;
    }

    if (cmd === "waifu" || cmd === "neko") {
      const res = await fetchJson(`https://api.waifu.pics/sfw/${cmd}`);
      await send({ image: { url: res.url }, caption: `✨ Random ${cmd}` });
      return;
    }

    if (cmd === "pokemon") {
      if (!text) return reply("⚡ Contoh: *.pokemon pikachu*");
      const p = await fetchJson(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(text.toLowerCase())}`);
      const types = p.types.map((t) => t.type.name).join(", ");
      const img = p.sprites?.other?.["official-artwork"]?.front_default || p.sprites?.front_default;
      const caption = `⚡ *${p.name.toUpperCase()}* (#${p.id})\n• Tipe: ${types}\n• Tinggi: ${p.height / 10}m | Berat: ${p.weight / 10}kg`;
      if (img) await send({ image: { url: img }, caption });
      else await reply(caption);
      return;
    }

    if (cmd === "meme") {
      const m = await fetchJson("https://meme-api.com/gimme");
      await send({ image: { url: m.url }, caption: `😂 *${m.title}*` });
      return;
    }

    if (cmd === "joke") {
      const j = await fetchJson("https://official-joke-api.appspot.com/random_joke");
      return reply(`🤣 ${j.setup}\n\n👉 *${j.punchline}*`);
    }

    if (cmd === "quote") {
      const q = await fetchJson("https://zenquotes.io/api/random");
      const item = q[0];
      return reply(`💬 _"${item.q}"_\n— *${item.a}*`);
    }

    if (cmd === "tebakkata") {
      const bank = [
        { soal: "Benda ini punya gigi tapi tidak bisa menggigit", jawab: "sisir" },
        { soal: "Semakin diisi semakin ringan", jawab: "balon" },
        { soal: "Jika disebut namanya langsung pecah", jawab: "hening" },
        { soal: "Punya leher tapi tidak punya kepala", jawab: "botol" },
        { soal: "Selalu datang tapi tidak pernah tiba", jawab: "besok" },
      ];
      const pick = bank[Math.floor(Math.random() * bank.length)];
      activeGames.set(jid, { type: "tebakkata", answer: pick.jawab });
      return reply(`🧩 *TEBAK KATA*\n\nSoal: _${pick.soal}_\n\n(Balas langsung jawabannya tanpa prefix!)`);
    }

    if (cmd === "mathquiz") {
      const a = Math.floor(Math.random() * 40) + 10;
      const b = Math.floor(Math.random() * 30) + 5;
      const c = Math.floor(Math.random() * 10) + 2;
      const ans = a + b * c;
      activeGames.set(jid, { type: "mathquiz", answer: String(ans) });
      return reply(`🧮 *MATH QUIZ*\n\nBerapa hasil dari: *${a} + ${b} × ${c}* ?\n\n(Balas langsung angkanya!)`);
    }

    if (cmd === "khodam") {
      const target = text || pushName;
      const list = [
        "Macan Putih", "Naga Bonar", "Kulkas 2 Pintu", "Sapu Lidi Terbang",
        "Kucing Oren Barbar", "Tuyul Magang", "Charger Rusak", "Harimau Sumatera",
        "Bakwan Jagung", "Garuda Emas", "Kipas Angin Miyako",
      ];
      const hash = target.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
      return reply(`🔮 *Cek Khodam ${target}*\nKhodam yang mendampingi: *${list[hash % list.length]}* ✨`);
    }

    // ════════════════════════════════════════════════════════════════
    // 5. TOOLS & DEVELOPER (10 COMMAND)
    // ════════════════════════════════════════════════════════════════
    if (cmd === "ping") {
      const start = Date.now();
      const sent = await reply("🏓 Menghitung ping...");
      const ms = Date.now() - start;
      await send({ text: `⚡ *PONG!* Latensi: *${ms} ms*`, edit: sent.key }, {});
      return;
    }

    if (cmd === "runtime") {
      const mem = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
      return reply(
        `🖥️ *Status Server Bot*\n• Uptime: ${formatDuration(process.uptime())}\n` +
          `• RAM: ${mem} MB\n• Node.js: ${process.version}\n• Platform: ${os.platform()} (${os.arch()})`
      );
    }

    if (cmd === "owner") {
      const vcard =
        `BEGIN:VCARD\nVERSION:3.0\nFN:${config.ownerName}\n` +
        `TEL;type=CELL;type=VOICE;waid=${config.ownerNumber}:+${config.ownerNumber}\nEND:VCARD`;
      await send({ contacts: { displayName: config.ownerName, contacts: [{ vcard }] } });
      return;
    }

    if (cmd === "qr") {
      if (!text) return reply("📱 Contoh: *.qr https://google.com*");
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=512x512&data=${encodeURIComponent(text)}`;
      await send({ image: { url: qrUrl }, caption: `✅ QR Code untuk:\n${text}` });
      return;
    }

    if (cmd === "short") {
      if (!text) return reply("🔗 Contoh: *.short https://github.com*");
      const buf = await fetchBuffer(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(text)}`);
      return reply(`🔗 *Shortlink:*\n${buf.toString("utf-8")}`);
    }

/**
 * Evaluasi ekspresi matematika tanpa Function()/eval() (hindari RCE).
 * Hanya mendukung angka, + - * / %, kurung, dan unary +/-.
 */
function safeEvalMath(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) { num += expr[i]; i++; }
      tokens.push({ type: 'NUM', value: parseFloat(num) });
      continue;
    }
    if ('+-*/%()'.includes(ch)) {
      tokens.push({ type: ch === '(' ? 'LPAREN' : ch === ')' ? 'RPAREN' : 'OP', value: ch });
      i++;
      continue;
    }
    throw new Error('Karakter tidak valid dalam ekspresi matematika');
  }
  if (tokens.length === 0) throw new Error('Ekspresi kosong');

  let pos = 0;
  const peek = () => pos < tokens.length ? tokens[pos] : null;
  const consume = () => tokens[pos++];

  const parseExpression = () => {
    let left = parseTerm();
    while (true) {
      const t = peek();
      if (t && t.type === 'OP' && (t.value === '+' || t.value === '-')) {
        consume();
        const right = parseTerm();
        left = t.value === '+' ? left + right : left - right;
      } else break;
    }
    return left;
  };

  const parseTerm = () => {
    let left = parseFactor();
    while (true) {
      const t = peek();
      if (t && t.type === 'OP' && (t.value === '*' || t.value === '/' || t.value === '%')) {
        consume();
        const right = parseFactor();
        if (t.value === '*') left = left * right;
        else if (t.value === '/') { if (right === 0) throw new Error('Pembagian dengan nol'); left = left / right; }
        else left = left % right;
      } else break;
    }
    return left;
  };

  const parseFactor = () => {
    const t = peek();
    if (t && t.type === 'OP' && t.value === '-') { consume(); return -parseFactor(); }
    if (t && t.type === 'OP' && t.value === '+') { consume(); return parseFactor(); }
    if (t && t.type === 'LPAREN') {
      consume();
      const val = parseExpression();
      const t2 = peek();
      if (!t2 || t2.type !== 'RPAREN') throw new Error('Kurung tutup hilang');
      consume();
      return val;
    }
    if (t && t.type === 'NUM') { consume(); return t.value; }
    throw new Error('Ekspresi matematika tidak valid');
  };

  const result = parseExpression();
  if (pos !== tokens.length) throw new Error('Token tersisa di akhir ekspresi');
  if (!Number.isFinite(result)) throw new Error('Hasil tidak valid');
  return result;
}

    if (cmd === "ipinfo") {
      const ip = text || "";
      const info = await fetchJson(`https://ipwho.is/${encodeURIComponent(ip)}`);
      if (!info.success) return reply("❌ IP tidak valid atau tidak ditemukan.");
      return reply(
        `🌐 *IP Lookup: ${info.ip}*\n• Lokasi: ${info.city}, ${info.region}, ${info.country}\n` +
          `• ISP: ${info.connection?.isp || "-"}\n• Zona Waktu: ${info.timezone?.id || "-"}`
      );
    }

    if (cmd === "calc") {
      if (!text) return reply("🧮 Contoh: *.calc (25 * 4) + 10*");
      if (!/^[0-9+\-*/().\s%]+$/.test(text)) {
        return reply("❌ Hanya karakter matematika dasar (+ - * / % ( )) yang diizinkan.");
      }
      try {
        const result = safeEvalMath(text);
        return reply(`🧮 *${text}* = *${result}*`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    if (cmd === "pass") {
      const len = Math.min(Math.max(parseInt(args[0] || "16", 10) || 16, 6), 64);
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*";
      let out = "";
      const bytes = crypto.randomBytes(len);
      for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
      return reply(`🔐 *Password (${len} karakter):*\n\`${out}\``);
    }

    if (cmd === "base64") {
      const mode = (args[0] || "").toLowerCase();
      const payload = args.slice(1).join(" ");
      if (!payload || (mode !== "enc" && mode !== "dec")) {
        return reply("🔠 Contoh:\n• *.base64 enc Halo*\n• *.base64 dec SGFsbw==*");
      }
      const res =
        mode === "enc"
          ? Buffer.from(payload, "utf-8").toString("base64")
          : Buffer.from(payload, "base64").toString("utf-8");
      return reply(`🔠 *Hasil Base64 (${mode}):*\n${res}`);
    }

    if (cmd === "hash") {
      if (!text) return reply("#️⃣ Contoh: *.hash rahasia123*");
      const md5 = crypto.createHash("md5").update(text).digest("hex");
      const sha256 = crypto.createHash("sha256").update(text).digest("hex");
      return reply(`#️⃣ *Hash Generator*\n• MD5: \`${md5}\`\n• SHA256: \`${sha256}\``);
    }


    // ════════════════════════════════════════════════════════════════
    // 7. 10 COMMAND TAMBAHAN (BMKG, DOWNLOADER, LIRIK, DEV, TOOLS)
    // ════════════════════════════════════════════════════════════════
    if (cmd === "gempa") {
      const res = await fetchJson("https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json");
      const g = res.Infogempa?.gempa;
      if (!g) return reply("❌ Data gempa BMKG tidak tersedia.");
      const caption =
        `🌋 *INFO GEMPA TERKINI (BMKG)*\n\n` +
        `• Waktu: ${g.Tanggal} ${g.Jam}\n` +
        `• Magnitudo: *${g.Magnitude}* | Kedalaman: ${g.Kedalaman}\n` +
        `• Lokasi: ${g.Wilayah} (${g.Lintang}, ${g.Bujur})\n` +
        `• Potensi: ${g.Potensi}\n` +
        `• Dirasakan: ${g.Dirasakan || "-"}`;
      if (g.Shakemap) {
        await send({ image: { url: `https://data.bmkg.go.id/DataMKG/TEWS/${g.Shakemap}` }, caption });
      } else {
        await reply(caption);
      }
      return;
    }

    if (cmd === "tiktok" || cmd === "tt") {
      if (!text) return reply("🎵 Contoh: *.tiktok https://vt.tiktok.com/...*");
      await reply("⏳ Mengambil video TikTok...");
      const res = await fetchJson(`https://www.tikwm.com/api/?url=${encodeURIComponent(text)}`);
      const d = res.data;
      if (!d?.play) return reply("❌ Gagal mengambil video TikTok. Pastikan link valid.");
      await send({
        video: { url: d.play },
        caption: `🎵 *${d.title || "TikTok Video"}*\n👤 Author: ${d.author?.nickname || "-"}`,
      });
      return;
    }

    if (cmd === "aio") {
      if (!text) return reply("📥 Contoh: *.aio https://www.instagram.com/reel/...*");
      await reply("⏳ Mengunduh media...");
      const res = await fetchJson(`https://api.ryzumi.net/api/downloader/all-in-one?url=${encodeURIComponent(text)}`);
      const mediaUrl = res.url || res.data?.url || res.medias?.[0]?.url || res.data?.medias?.[0]?.url;
      if (!mediaUrl) return reply("❌ Media tidak ditemukan dari URL tersebut.");
      const isImg = new RegExp("\\.(jpg|jpeg|png|webp)(\\?|$)", "i").test(mediaUrl);
      await send(isImg ? { image: { url: mediaUrl }, caption: "✅ Berhasil diunduh" } : { video: { url: mediaUrl }, caption: "✅ Berhasil diunduh" });
      return;
    }

    if (cmd === "tts") {
      const lang = args[0] || "id";
      const phrase = args.slice(1).join(" ");
      if (!phrase) return reply("🗣️ Contoh: *.tts id Halo semuanya*");
      const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(lang)}&client=tw-ob&q=${encodeURIComponent(phrase)}`;
      const audioBuf = await fetchBuffer(ttsUrl);
      await send({ audio: audioBuf, mimetype: "audio/mpeg", ptt: true });
      return;
    }

    if (cmd === "lirik") {
      if (!text) return reply("🎶 Contoh: *.lirik Nadin Amizah Bertaut*");
      const res = await fetchJson(`https://lrclib.net/api/search?q=${encodeURIComponent(text)}`);
      const track = res?.[0];
      if (!track?.plainLyrics) return reply("❌ Lirik lagu tidak ditemukan.");
      return reply(`🎶 *${track.trackName} — ${track.artistName}*\n\n${track.plainLyrics.slice(0, 3500)}`);
    }

    if (cmd === "dns") {
      const domain = args[0];
      const type = (args[1] || "A").toUpperCase();
      if (!domain) return reply("🌐 Contoh: *.dns google.com A*");
      const res = await fetchJson(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${encodeURIComponent(type)}`);
      if (!res.Answer?.length) return reply(`❌ Record ${type} untuk ${domain} tidak ditemukan.`);
      const lines = res.Answer.map((a) => `• ${a.data} (TTL: ${a.TTL}s)`).join("\n");
      return reply(`🌐 *DNS Lookup: ${domain} (${type})*\n${lines}`);
    }

    if (cmd === "npm") {
      if (!text) return reply("📦 Contoh: *.npm @rexxhayanasi/elaina-baileys*");
      const pkgData = await fetchJson(`https://registry.npmjs.org/${encodeURIComponent(text)}`);
      const latest = pkgData["dist-tags"]?.latest || "-";
      const info = pkgData.versions?.[latest] || {};
      return reply(
        `📦 *NPM: ${pkgData.name}*\n` +
        `• Versi Terbaru: *${latest}*\n` +
        `• Lisensi: ${pkgData.license || info.license || "-"}\n` +
        `• Deskripsi: ${pkgData.description || "-"}\n` +
        `• URL: https://www.npmjs.com/package/${pkgData.name}`
      );
    }

    if (cmd === "ssweb") {
      if (!text) return reply("🖥️ Contoh: *.ssweb https://github.com*");
      const targetUrl = text.startsWith("http") ? text : `https://${text}`;
      await reply("⏳ Mengambil screenshot website...");
      const res = await fetchJson(`https://api.microlink.io/?url=${encodeURIComponent(targetUrl)}&screenshot=true`);
      const ssUrl = res.data?.screenshot?.url;
      if (!ssUrl) return reply("❌ Gagal mengambil screenshot.");
      await send({ image: { url: ssUrl }, caption: `🖥️ Screenshot: ${targetUrl}` });
      return;
    }

    if (cmd === "negara") {
      if (!text) return reply("🏳️ Contoh: *.negara Indonesia*");
      const res = await fetchJson(`https://restcountries.com/v3.1/name/${encodeURIComponent(text)}`);
      const c = res?.[0];
      if (!c) return reply("❌ Negara tidak ditemukan.");
      const curr = Object.values(c.currencies || {})[0];
      const langs = Object.values(c.languages || {}).join(", ");
      const caption =
        `🏳️ *${c.name?.common} (${c.name?.official})*\n` +
        `• Ibu Kota: ${c.capital?.[0] || "-"}\n` +
        `• Wilayah: ${c.region} (${c.subregion || "-"})\n` +
        `• Populasi: ${Number(c.population).toLocaleString("id-ID")}\n` +
        `• Mata Uang: ${curr ? `${curr.name} (${curr.symbol})` : "-"}\n` +
        `• Bahasa: ${langs || "-"}`;
      if (c.flags?.png) await send({ image: { url: c.flags.png }, caption });
      else await reply(caption);
      return;
    }

    if (cmd === "fakta") {
      const f = await fetchJson("https://uselessfacts.jsph.pl/api/v2/facts/random?language=en");
      const tr = await fetchJson(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(f.text)}&langpair=en|id`);
      return reply(`💡 *Fakta Unik:*\n${tr.responseData?.translatedText || f.text}`);
    }

    // ════════════════════════════════════════════════════════════════
    // 6. GROUP MANAGEMENT (8 COMMAND)
    // ════════════════════════════════════════════════════════════════
    const groupCommands = ["groupinfo", "tagall", "hidetag", "linkgc", "kick", "add", "promote", "demote"];
    if (groupCommands.includes(cmd)) {
      if (!isGroup) return reply("👥 Perintah ini hanya bisa digunakan di dalam *Grup WhatsApp*.");
      const meta = await sock.groupMetadata(jid);
      const participants = meta.participants || [];
      const allIds = participants.map((p) => p.id);

      if (cmd === "groupinfo") {
        const admins = participants.filter((p) => p.admin).length;
        return reply(
          `👥 *Info Grup: ${meta.subject}*\n• Anggota: ${participants.length} (${admins} Admin)\n• Deskripsi:\n${meta.desc || "-"}`
        );
      }

      if (cmd === "tagall") {
        const header = text ? `📢 *${text}*\n\n` : "📢 *Tag All Member*\n\n";
        const tags = allIds.map((id) => `@${id.split("@")[0]}`).join(" ");
        await send({ text: header + tags, mentions: allIds });
        return;
      }

      if (cmd === "hidetag") {
        await send({ text: text || "📢 Pengumuman!", mentions: allIds }, {});
        return;
      }

      if (cmd === "linkgc") {
        const code = await sock.groupInviteCode(jid);
        return reply(`🔗 *Link Undangan Grup:*\nhttps://chat.whatsapp.com/${code}`);
      }

      const ctx = normalized?.extendedTextMessage?.contextInfo;
      const mentioned = ctx?.mentionedJid || [];
      const quotedUser = ctx?.participant;
      const targetUser = mentioned[0] || quotedUser;

      if (cmd === "kick") {
        if (!targetUser) return reply("👢 Tag atau reply orang yang ingin dikeluarkan.");
        await sock.groupParticipantsUpdate(jid, [targetUser], "remove");
        return reply(`✅ Berhasil mengeluarkan @${targetUser.split("@")[0]}.`);
      }

      if (cmd === "add") {
        const num = text.replace(/[^0-9]/g, "");
        if (!num) return reply("➕ Contoh: *.add 6281234567890*");
        await sock.groupParticipantsUpdate(jid, [`${num}@s.whatsapp.net`], "add");
        return reply(`✅ Mencoba menambahkan ${num} ke grup.`);
      }

      if (cmd === "promote") {
        if (!targetUser) return reply("⬆️ Tag atau reply member yang ingin dijadikan Admin.");
        await sock.groupParticipantsUpdate(jid, [targetUser], "promote");
        return reply(`✅ @${targetUser.split("@")[0]} sekarang menjadi Admin.`);
      }

      if (cmd === "demote") {
        if (!targetUser) return reply("⬇️ Tag atau reply Admin yang ingin diturunkan.");
        await sock.groupParticipantsUpdate(jid, [targetUser], "demote");
        return reply(`✅ @${targetUser.split("@")[0]} diturunkan menjadi member biasa.`);
      }
    }
  } catch (err) {
    cmdFailed = true;
    logRow("ERR", "." + cmd, isGroup ? "❖ Group" : "◈ Private", pushName, Date.now() - cmdStart);
    await reply(`⚠️ Terjadi kendala pada command *.${cmd}*:\n_${err?.message || "Unknown error"}_`).catch(() => {});
  } finally {
    if (!cmdFailed && cmd) logRow("CMD", "." + cmd, isGroup ? "❖ Group" : "◈ Private", pushName, Date.now() - cmdStart);
    if (spinTimer) clearInterval(spinTimer);
    if (loadingMsg?.key) {
      await sock.sendMessage(jid, { text: `✅ *Selesai* (\`${config.prefix}${cmd}\`)`, edit: loadingMsg.key }).catch(() => {});
    }
  }
  const __hints = suggestCommands(cmd, typeof MENU_CATEGORIES !== "undefined" ? MENU_CATEGORIES : []);
  if (__hints.length) {
    await reply(`❓ Perintah *.${cmd}* tidak ditemukan.\n💡 Mungkin maksud kamu: ${__hints.map((h) => `*.${h}*`).join(", ")}`).catch(() => {});
  }
}
