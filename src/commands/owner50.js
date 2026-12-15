import { getMetricsSnapshot } from "../lib/prod-metrics.js";
import { heavyQueue } from "../lib/task-queue.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import util from "node:util";
import { exec as execCb } from "node:child_process";
import { downloadMediaMessage } from "@rexxhayanasi/elaina-baileys";
import { loadBotConfig, saveBotConfig, updateBotConfig, getApiKey } from "../lib/bot-config.js";

const exec = util.promisify(execCb);

export const OWNER50_COMMANDS = [
  "setapikey", "delapikey", "listapikey", "testapikey", "setaiprovider", "setaimodel", "resetai", "setenv", "getenv", "backupconfig",
  "setbotname", "setownername", "addowner", "delowner", "listowner", "setprefix", "selfmode", "publicmode", "autoread", "autotyping",
  "autorecord", "anticall", "setchannel", "maintenance", "cekconfig",
  "ban", "unban", "listban", "addprem", "delprem", "listprem", "bc", "bcgc", "listgc", "leavegc",
  "eval", "exec", "ping", "runtime", "sysinfo", "ram", "speedtest", "clearcache", "restart", "shutdown",
  "setppbot", "setbiobot", "join", "block", "unblock"
];

function numOnly(jid) {
  return String(jid || "").split("@")[0].split(":")[0].replace(/[^0-9]/g, "");
}

function maskSecret(val) {
  if (!val) return "❌ Belum diatur";
  if (val.length <= 8) return "****" + val.slice(-2);
  return val.slice(0, 4) + "••••" + val.slice(-4);
}

function isOwnerUser(sock, sender, msg, cfg) {
  if (msg?.key?.fromMe) return true;
  const s = numOnly(sender);
  if (!s) return false;
  const botNum = numOnly(sock.user?.id);
  if (botNum && s === botNum) return true;
  const envOwner = numOnly(process.env.OWNER_NUMBER || "");
  if (envOwner && s === envOwner) return true;
  return (cfg.ownerNumbers || []).some((o) => numOnly(o) === s);
}

function getTargetNum(msg, args) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo || {};
  if (ctx.mentionedJid?.length) return numOnly(ctx.mentionedJid[0]);
  if (ctx.participant) return numOnly(ctx.participant);
  const raw = (args[0] || "").replace(/[^0-9]/g, "");
  if (raw.length >= 8) return raw.startsWith("0") ? "62" + raw.slice(1) : raw;
  return "";
}

function formatUptime(sec) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${d}h ${h}j ${m}m ${s}d`;
}

export async function handleOwner50Command({ sock, msg, cmd, args, text, jid, sender, reply }) {
  if (!OWNER50_COMMANDS.includes(cmd)) return false;

  const cfg = loadBotConfig();
  const publicSafe = new Set(["ping", "runtime"]);

  if (!publicSafe.has(cmd) && !isOwnerUser(sock, sender, msg, cfg)) {
    await reply("🔐 Perintah ini khusus *Owner Bot* cuy!");
    return true;
  }

  const privateOnlySecret = new Set(["eval", "exec", "setapikey", "delapikey", "listapikey", "setenv", "getenv", "backupconfig"]);
  if (privateOnlySecret.has(cmd) && jid.endsWith("@g.us")) {
    await reply("🔐 Demi keamanan token & sistem, jalankan perintah ini di *Private Chat* saja!");
    return true;
  }


  switch (cmd) {
    case "setapikey": {
      const provider = (args[0] || "").toLowerCase();
      const key = args.slice(1).join(" ").trim();
      const valid = ["openai", "gemini", "groq", "openrouter", "stability", "custom"];
      if (!valid.includes(provider) || !key) {
        return await reply(`⚙️ Format: *.setapikey <provider> <token>*\nProvider: ${valid.join(", ")}\nContoh: *.setapikey gemini AIzaSy...*`), true;
      }
      cfg.apiKeys[provider] = key;
      saveBotConfig(cfg);
      process.env[`${provider.toUpperCase()}_API_KEY`] = key;
      await reply(`✅ API Key *${provider.toUpperCase()}* tersimpan (${maskSecret(key)}) & langsung aktif!`);
      return true;
    }

    case "delapikey": {
      const provider = (args[0] || "").toLowerCase();
      if (!(provider in cfg.apiKeys)) return await reply("Contoh: *.delapikey openai*"), true;
      cfg.apiKeys[provider] = "";
      saveBotConfig(cfg);
      delete process.env[`${provider.toUpperCase()}_API_KEY`];
      await reply(`🗑️ API Key *${provider.toUpperCase()}* telah dihapus.`);
      return true;
    }

    case "listapikey": {
      const lines = Object.keys(cfg.apiKeys).map((p) => `• *${p.toUpperCase()}:* ${maskSecret(getApiKey(p))}`);
      await reply(`🔑 *DAFTAR API KEY BOT*\nProvider AI: *${cfg.aiProvider}*\nModel Override: *${cfg.aiModel || "Default"}*\n\n${lines.join("\n")}`);
      return true;
    }

    case "testapikey": {
      const provider = (args[0] || cfg.aiProvider || "gemini").toLowerCase();
      const key = getApiKey(provider);
      if (!key) return await reply(`❌ API Key *${provider.toUpperCase()}* belum diset. Pakai *.setapikey ${provider} <token>*`), true;
      try {
        if (provider === "gemini") {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(10000) });
          await reply(r.ok ? `✅ Koneksi *Gemini API* valid (HTTP ${r.status})!` : `❌ Gemini API ditolak (HTTP ${r.status}).`);
        } else if (provider === "openai") {
          const r = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10000) });
          await reply(r.ok ? `✅ Koneksi *OpenAI API* valid (HTTP ${r.status})!` : `❌ OpenAI API ditolak (HTTP ${r.status}).`);
        } else if (provider === "groq") {
          const r = await fetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10000) });
          await reply(r.ok ? `✅ Koneksi *Groq API* valid (HTTP ${r.status})!` : `❌ Groq API ditolak (HTTP ${r.status}).`);
        } else {
          await reply(`ℹ️ Key *${provider.toUpperCase()}* terdeteksi (${maskSecret(key)}).`);
        }
      } catch (e) {
        await reply(`⚠️ Gagal tes API (${e.message}).`);
      }
      return true;
    }

    case "setaiprovider": {
      const p = (args[0] || "").toLowerCase();
      const allowed = ["auto", "gemini", "openai", "groq", "openrouter", "pollinations"];
      if (!allowed.includes(p)) return await reply(`Pilih provider: *${allowed.join(" | ")}*`), true;
      updateBotConfig({ aiProvider: p });
      await reply(`🤖 Prioritas AI diubah ke: *${p.toUpperCase()}*`);
      return true;
    }

    case "setaimodel": {
      if (!text) return await reply("Contoh: *.setaimodel gemini-2.5-flash* atau *.setaimodel gpt-4o-mini*"), true;
      updateBotConfig({ aiModel: text.trim() });
      await reply(`🧠 Model AI diatur ke: *${text.trim()}*`);
      return true;
    }

    case "resetai": {
      updateBotConfig({ aiProvider: "auto", aiModel: "" });
      await reply("🔄 Pengaturan provider & model AI dikembalikan ke *auto (default)*.");
      return true;
    }

    case "setenv": {
      const [k, ...rest] = args;
      const v = rest.join(" ").trim();
      if (!k || !v) return await reply("Format: *.setenv NAMA_VAR nilai*"), true;
      process.env[k] = v;
      cfg.envOverrides[k] = v;
      saveBotConfig(cfg);
      await reply(`✅ Env *${k}* diset ke *${maskSecret(v)}* dan disimpan.`);
      return true;
    }

    case "getenv": {
      const k = args[0];
      if (!k) return await reply("Format: *.getenv NAMA_VAR*"), true;
      const val = process.env[k] || cfg.envOverrides[k] || "";
      const isSecret = /(key|token|secret|pass|auth)/i.test(k);
      await reply(`📌 *${k}:* ${val ? (isSecret ? maskSecret(val) : val) : "❌ Kosong"}`);
      return true;
    }

    case "backupconfig": {
      saveBotConfig(cfg);
      const buf = fs.readFileSync(path.resolve("data/bot-settings.json"));
      await sock.sendMessage(jid, {
        document: buf,
        fileName: "bot-settings.json",
        mimetype: "application/json",
        caption: "📦 Backup konfigurasi bot (Jangan bagikan ke orang lain karena berisi API key!)."
      }, { quoted: msg });
      return true;
    }

    case "setbotname": {
      if (!text) return await reply("Contoh: *.setbotname ArabssBot MD*"), true;
      updateBotConfig({ botName: text.trim() });
      await reply(`🤖 Nama bot diubah menjadi *${text.trim()}*.`);
      return true;
    }

    case "setownername": {
      if (!text) return await reply("Contoh: *.setownername Azmi*"), true;
      updateBotConfig({ ownerName: text.trim() });
      await reply(`👑 Nama owner diubah menjadi *${text.trim()}*.`);
      return true;
    }

    case "addowner": {
      const num = getTargetNum(msg, args);
      if (!num) return await reply("Contoh: *.addowner 6281234567890* atau tag user."), true;
      if (!cfg.ownerNumbers.includes(num)) cfg.ownerNumbers.push(num);
      saveBotConfig(cfg);
      await reply(`👑 Nomor *${num}* ditambahkan ke daftar Owner.`);
      return true;
    }

    case "delowner": {
      const num = getTargetNum(msg, args);
      if (!num) return await reply("Contoh: *.delowner 6281234567890*"), true;
      cfg.ownerNumbers = cfg.ownerNumbers.filter((o) => numOnly(o) !== num);
      saveBotConfig(cfg);
      await reply(`🗑️ Nomor *${num}* dihapus dari daftar Owner.`);
      return true;
    }

    case "listowner": {
      const list = cfg.ownerNumbers.length ? cfg.ownerNumbers.map((o, i) => `${i + 1}. ${o}`).join("\n") : "_Hanya nomor bot utama_";
      await reply(`👑 *DAFTAR OWNER*\nNama: *${cfg.ownerName}*\n\n${list}`);
      return true;
    }

    case "setprefix": {
      if (!args[0]) return await reply("Contoh: *.setprefix !* atau *.setprefix .*"), true;
      updateBotConfig({ prefix: args[0] });
      await reply(`⚡ Prefix tersimpan ke config: *${args[0]}*`);
      return true;
    }

    case "selfmode": {
      updateBotConfig({ mode: "self" });
      await reply("🔒 Bot masuk ke *SELF MODE* (hanya merespon Owner).");
      return true;
    }

    case "publicmode": {
      updateBotConfig({ mode: "public" });
      await reply("🔓 Bot masuk ke *PUBLIC MODE* (merespon semua user).");
      return true;
    }

    case "autoread":
    case "autotyping":
    case "autorecord":
    case "anticall":
    case "maintenance": {
      const keyMap = { autoread: "autoRead", autotyping: "autoTyping", autorecord: "autoRecord", anticall: "antiCall", maintenance: "maintenance" };
      const k = keyMap[cmd];
      const mode = (args[0] || "").toLowerCase();
      const val = mode === "on" ? true : mode === "off" ? false : !cfg[k];
      updateBotConfig({ [k]: val });
      await reply(`⚙️ *${cmd.toUpperCase()}* sekarang: ${val ? "✅ *ON*" : "❌ *OFF*"}`);
      return true;
    }

    case "setchannel": {
      if (!text) return await reply("Masukkan link/kode saluran WhatsApp. Contoh: *.setchannel 0029VbDwvUnAojZ1I2fsK41C*"), true;
      const code = text.split("/").pop().trim();
      updateBotConfig({ channelInvite: code });
      await reply(`📢 Kode saluran auto-follow diset ke: *${code}*`);
      return true;
    }

    case "cekconfig": {
      const info = [
        `⚙️ *KONFIGURASI ARABSSBOT*`,
        `• Nama Bot: *${cfg.botName}*`,
        `• Owner: *${cfg.ownerName}* (${cfg.ownerNumbers.length} tambahan)`,
        `• Prefix: *${cfg.prefix}* | Mode: *${cfg.mode.toUpperCase()}*`,
        `• AutoRead: ${cfg.autoRead ? "✅" : "❌"} | AutoTyping: ${cfg.autoTyping ? "✅" : "❌"} | AutoRecord: ${cfg.autoRecord ? "✅" : "❌"}`,
        `• AntiCall: ${cfg.antiCall ? "✅" : "❌"} | Maintenance: ${cfg.maintenance ? "⚠️ ON" : "✅ OFF"}`,
        `• AI Provider: *${cfg.aiProvider}* (${cfg.aiModel || "default"})`,
        `• Channel Invite: \`${cfg.channelInvite}\``,
        `• Banned: *${cfg.bannedUsers.length}* | Premium: *${cfg.premiumUsers.length}*`
      ].join("\n");
      await reply(info);
      return true;
    }

    case "ban": {
      const num = getTargetNum(msg, args);
      if (!num) return await reply("Tag atau masukkan nomor target."), true;
      if (!cfg.bannedUsers.includes(num)) cfg.bannedUsers.push(num);
      saveBotConfig(cfg);
      await reply(`🚫 User *${num}* masuk daftar Banned.`);
      return true;
    }

    case "unban": {
      const num = getTargetNum(msg, args);
      if (!num) return await reply("Tag atau masukkan nomor target."), true;
      cfg.bannedUsers = cfg.bannedUsers.filter((u) => u !== num);
      saveBotConfig(cfg);
      await reply(`✅ Ban untuk *${num}* telah dicabut.`);
      return true;
    }

    case "listban": {
      await reply(cfg.bannedUsers.length ? `🚫 *User Banned (${cfg.bannedUsers.length}):*\n${cfg.bannedUsers.map((u, i) => `${i + 1}. ${u}`).join("\n")}` : "✨ Tidak ada user yang di-ban.");
      return true;
    }

    case "addprem": {
      const num = getTargetNum(msg, args);
      if (!num) return await reply("Tag atau masukkan nomor target."), true;
      if (!cfg.premiumUsers.includes(num)) cfg.premiumUsers.push(num);
      saveBotConfig(cfg);
      await reply(`💎 User *${num}* sekarang berstatus *PREMIUM*!`);
      return true;
    }

    case "delprem": {
      const num = getTargetNum(msg, args);
      if (!num) return await reply("Tag atau masukkan nomor target."), true;
      cfg.premiumUsers = cfg.premiumUsers.filter((u) => u !== num);
      saveBotConfig(cfg);
      await reply(`🗑️ Status Premium *${num}* dicabut.`);
      return true;
    }

    case "listprem": {
      await reply(cfg.premiumUsers.length ? `💎 *User Premium (${cfg.premiumUsers.length}):*\n${cfg.premiumUsers.map((u, i) => `${i + 1}. ${u}`).join("\n")}` : "Belum ada user Premium.");
      return true;
    }

    case "bc":
    case "bcgc": {
      if (!text) return await reply(`Contoh: *.${cmd} Halo semua, bot baru saja update fitur!*`), true;
      const groups = Object.values(await sock.groupFetchAllParticipating());
      let ok = 0;
      for (const g of groups) {
        try {
          await sock.sendMessage(g.id, { text: `📢 *BROADCAST ${cfg.botName.toUpperCase()}*\n━━━━━━━━━━━━━━━━━━\n${text}` });
          ok++;
          await new Promise((r) => setTimeout(r, 600));
        } catch {}
      }
      await reply(`✅ Broadcast terkirim ke *${ok}/${groups.length}* grup!`);
      return true;
    }

    case "listgc": {
      const groups = Object.values(await sock.groupFetchAllParticipating());
      const list = groups.slice(0, 30).map((g, i) => `${i + 1}. *${g.subject}* (${g.participants?.length || 0} member)\n   \`${g.id}\``).join("\n");
      await reply(`👥 *Daftar Grup Aktif (${groups.length}):*\n\n${list || "_Kosong_"}`);
      return true;
    }

    case "leavegc": {
      const targetJid = args[0]?.endsWith("@g.us") ? args[0] : (jid.endsWith("@g.us") ? jid : "");
      if (!targetJid) return await reply("Jalankan di dalam grup atau sertakan JID grup."), true;
      await reply("👋 Bot pamit keluar dari grup ini. Sampai jumpa!");
      await sock.groupLeave(targetJid);
      return true;
    }

    case "eval": {
      if (!text) return await reply("Masukkan kode JS. Contoh: *.eval 1 + 1*"), true;
      try {
        let out = await eval(`(async () => { return (${text}); })()`);
        if (typeof out !== "string") out = util.inspect(out, { depth: 2 });
        await reply(`💻 *EVAL OUTPUT:*\n\`\`\`\n${String(out).slice(0, 3000)}\n\`\`\``);
      } catch (e) {
        await reply(`❌ *EVAL ERROR:*\n\`\`\`\n${e.stack || e.message}\n\`\`\``);
      }
      return true;
    }

    case "exec": {
      if (!text) return await reply("Contoh: *.exec ls -la*"), true;
      try {
        const { stdout, stderr } = await exec(text, { timeout: 20000 });
        const out = (stdout || stderr || "✅ Selesai tanpa output.").slice(0, 3000);
        await reply(`🐚 *SHELL OUTPUT:*\n\`\`\`\n${out}\n\`\`\``);
      } catch (e) {
        await reply(`❌ *SHELL ERROR:*\n\`\`\`\n${(e.stderr || e.message).slice(0, 2000)}\n\`\`\``);
      }
      return true;
    }

    case "ping": {
      const t0 = Date.now();
      const sent = await sock.sendMessage(jid, { text: "🏓 Pong..." }, { quoted: msg });
      const ms = Date.now() - t0;
      await sock.sendMessage(jid, { text: `⚡ *Pong!* Latency: *${ms} ms*`, edit: sent.key });
      return true;
    }

    case "runtime": {
      await reply(`⏱️ *Runtime Bot:* ${formatUptime(process.uptime())}\n🖥️ *Uptime Sistem:* ${formatUptime(os.uptime())}`);
      return true;
    }

    case "sysinfo": {
      const totalRam = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2);
      const freeRam = (os.freemem() / 1024 / 1024 / 1024).toFixed(2);
      await reply(
        `🖥️ *SYSTEM INFO*\n` +
        `• OS: ${os.type()} ${os.release()} (${os.arch()})\n` +
        `• Node.js: ${process.version}\n` +
        `• CPU: ${os.cpus()?.[0]?.model || "ARM64"} (${os.cpus().length} core)\n` +
        `• RAM Free/Total: ${freeRam} GB / ${totalRam} GB\n` +
        `• Uptime Bot: ${formatUptime(process.uptime())}` +
        `\n• RSS Node.js: ${getMetricsSnapshot().rssMb} MB` +
        `\n• Total CMD: ${getMetricsSnapshot().totalCommands} | Error: ${getMetricsSnapshot().totalErrors}` +
        `\n• Heavy Queue: ${heavyQueue.active}/${heavyQueue.maxConcurrent} aktif (${heavyQueue.queue.length} antre)` +
        `\n• Top CMD: ${getMetricsSnapshot().top}`
      );
      return true;
    }

    case "ram": {
      const m = process.memoryUsage();
      const mb = (v) => (v / 1024 / 1024).toFixed(1) + " MB";
      await reply(`🧠 *MEMORY USAGE*\n• RSS: *${mb(m.rss)}*\n• Heap Used: *${mb(m.heapUsed)}*\n• Heap Total: *${mb(m.heapTotal)}*\n• External: *${mb(m.external)}*`);
      return true;
    }

    case "speedtest": {
      const t0 = Date.now();
      const r = await fetch("https://speed.cloudflare.com/__down?bytes=2000000", { signal: AbortSignal.timeout(15000) });
      await r.arrayBuffer();
      const sec = Math.max(0.05, (Date.now() - t0) / 1000);
      const mbps = ((2 * 8) / sec).toFixed(2);
      await reply(`🚀 *Network Speed Test*\n• Download 2MB: *${sec.toFixed(2)}s*\n• Estimasi Speed: *~${mbps} Mbps*`);
      return true;
    }

    case "clearcache": {
      const tmp = os.tmpdir();
      let removed = 0;
      for (const f of fs.readdirSync(tmp)) {
        if (f.startsWith("arabs-") || f.startsWith("elaina-") || f.startsWith("code2vid")) {
          fs.rmSync(path.join(tmp, f), { recursive: true, force: true });
          removed++;
        }
      }
      await reply(`🧹 Cache dibersihkan (*${removed}* item temp dihapus).`);
      return true;
    }

    case "restart": {
      await reply("🔄 Merestart bot... (Jika dijalankan lewat loop/PM2, bot akan aktif kembali dalam beberapa detik)");
      setTimeout(() => process.exit(0), 1000);
      return true;
    }

    case "shutdown": {
      await reply("🛑 Mematikan bot dengan aman. Sampai jumpa!");
      setTimeout(() => process.exit(1), 1000);
      return true;
    }

    case "setppbot": {
      const qm = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const targetMsg = qm?.imageMessage ? { message: qm } : (msg.message?.imageMessage ? msg : null);
      if (!targetMsg) return await reply("Kirim atau reply gambar dengan caption *.setppbot*"), true;
      const buf = await downloadMediaMessage(targetMsg, "buffer", {});
      await sock.updateProfilePicture(sock.user.id, buf);
      await reply("🖼️ Foto profil bot berhasil diubah!");
      return true;
    }

    case "setbiobot": {
      if (!text) return await reply("Contoh: *.setbiobot ArabssBot MD Aktif 24 Jam*"), true;
      await sock.updateProfileStatus(text.slice(0, 139));
      await reply(`✅ Bio WhatsApp bot diubah menjadi:\n_${text.slice(0, 139)}_`);
      return true;
    }

    case "join": {
      const m = text.match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/);
      if (!m) return await reply("Contoh: *.join https://chat.whatsapp.com/xxxxx*"), true;
      const res = await sock.groupAcceptInvite(m[1]);
      await reply(`✅ Berhasil masuk ke grup! (${res})`);
      return true;
    }

    case "block": {
      const num = getTargetNum(msg, args);
      if (!num) return await reply("Tag atau masukkan nomor yang mau diblokir."), true;
      await sock.updateBlockStatus(`${num}@s.whatsapp.net`, "block");
      await reply(`🚫 Nomor *${num}* telah diblokir.`);
      return true;
    }

    case "unblock": {
      const num = getTargetNum(msg, args);
      if (!num) return await reply("Tag atau masukkan nomor yang mau dibuka blokirnya."), true;
      await sock.updateBlockStatus(`${num}@s.whatsapp.net`, "unblock");
      await reply(`✅ Blokir nomor *${num}* telah dibuka.`);
      return true;
    }
  }

  return false;
}
