import { hasBlockedLink } from "../lib/link-whitelist.js";
import { checkGroupAntiRaid } from "../lib/anti-raid.js";
import { writeJsonAtomic, readJsonWithRecovery } from "../lib/atomic-fs.js";
const __spamWindow = new Map();
import fs from "node:fs";
import path from "node:path";
import { downloadMediaMessage } from "@rexxhayanasi/elaina-baileys";

const groupStore = new Map();

const GROUP_STATE_PATH = path.resolve("data/group-state.json");
let __saveTimer = null;

function hydrateGroupEntry(raw = {}) {
  return {
    antilink: Boolean(raw.antilink),
    antitoxic: Boolean(raw.antitoxic),
    antispam: Boolean(raw.antispam),
    antiviewonce: Boolean(raw.antiviewonce),
    welcome: Boolean(raw.welcome),
    goodbye: Boolean(raw.goodbye),
    welcomeText: raw.welcomeText || "👋 Selamat datang *{user}* di *{group}*!\nJangan lupa baca *.rules* ya.",
    goodbyeText: raw.goodbyeText || "👋 Sampai jumpa *{user}*, semoga sukses selalu!",
    rules: raw.rules || "1. Saling menghargai antar member.\n2. Dilarang spam & kirim link sembarangan.\n3. Ikuti arahan admin grup.",
    pinnedNote: raw.pinnedNote || null,
    warns: new Map(raw.warns || []),
    muted: new Set(raw.muted || []),
    afk: new Map(),
    badWords: new Set(raw.badWords || ["anjing", "bangsat", "kontol", "memek", "babi", "tolol", "goblok"]),
    absen: { active: false, topic: "", list: new Map() },
    stats: new Map(raw.stats || [])
  };
}

function loadGroupStoreFromDisk() {
  try {
    const parsed = readJsonWithRecovery(GROUP_STATE_PATH);
    if (!parsed) return;
    for (const [k, v] of Object.entries(parsed)) {
      groupStore.set(k, hydrateGroupEntry(v));
    }
  } catch {}
}


export function flushGroupStoreNow() {
  if (__saveTimer) {
    clearTimeout(__saveTimer);
    __saveTimer = null;
  }
  try {
    const out = {};
    for (const [k, d] of groupStore.entries()) {
      out[k] = {
        antilink: d.antilink,
        antitoxic: d.antitoxic,
        antispam: d.antispam,
        antiviewonce: d.antiviewonce,
        welcome: d.welcome,
        goodbye: d.goodbye,
        welcomeText: d.welcomeText,
        goodbyeText: d.goodbyeText,
        rules: d.rules,
        pinnedNote: d.pinnedNote,
        warns: [...d.warns.entries()],
        muted: [...d.muted],
        badWords: [...d.badWords],
        stats: [...d.stats.entries()]
      };
    }
    writeJsonAtomic(GROUP_STATE_PATH, out);
  } catch {}
}

function scheduleSaveGroupStore() {
  if (__saveTimer) return;
  __saveTimer = setTimeout(() => {
    __saveTimer = null;
    try {
      const out = {};
      for (const [k, d] of groupStore.entries()) {
        out[k] = {
          antilink: d.antilink,
          antitoxic: d.antitoxic,
          antispam: d.antispam,
          antiviewonce: d.antiviewonce,
          welcome: d.welcome,
          goodbye: d.goodbye,
          welcomeText: d.welcomeText,
          goodbyeText: d.goodbyeText,
          rules: d.rules,
          pinnedNote: d.pinnedNote,
          warns: [...d.warns.entries()],
          muted: [...d.muted],
          badWords: [...d.badWords],
          stats: [...d.stats.entries()]
        };
      }
      writeJsonAtomic(GROUP_STATE_PATH, out);
    } catch {}
  }, 3000);
}

loadGroupStoreFromDisk();

export function getGroupData(jid) {
  if (!groupStore.has(jid)) {
    groupStore.set(jid, {
      antilink: false,
      antitoxic: false,
      antispam: false,
      antiviewonce: false,
      welcome: false,
      goodbye: false,
      welcomeText: "👋 Selamat datang *{user}* di *{group}*!\nJangan lupa baca *.rules* ya.",
      goodbyeText: "👋 Sampai jumpa *{user}*, semoga sukses selalu!",
      rules: "1. Saling menghargai antar member.\n2. Dilarang spam & kirim link sembarangan.\n3. Ikuti arahan admin grup.",
      pinnedNote: null,
      warns: new Map(),
      muted: new Set(),
      afk: new Map(),
      badWords: new Set(["anjing", "bangsat", "kontol", "memek", "babi", "tolol", "goblok"]),
      absen: { active: false, topic: "", list: new Map() },
      stats: new Map()
    });
  }
  scheduleSaveGroupStore();
  return groupStore.get(jid);
}

export const GROUP50_COMMANDS = [
  "kick", "add", "promote", "demote", "tagall", "hidetag", "listadmin", "listmember", "tagadmin", "revoke",
  "linkgrup", "infogrup", "setname", "setdesc", "setppgrup", "bukagrup", "tutupgrup", "lockinfo", "unlockinfo", "ephemeral",
  "antilink", "antitoxic", "antispam", "antiviewonce", "welcome", "setwelcome", "goodbye", "setgoodbye", "warn", "unwarn",
  "poll", "announce", "rules", "setrules", "pinpesan", "cekpin", "unpinpesan", "absen", "hadir", "cekabsen",
  "afk", "listafk", "cekwarn", "resetwarn", "bantag", "muteuser", "unmuteuser", "listmute", "grupstats", "resetstats"
];

function formatNum(jid) {
  return String(jid || "").split("@")[0].split(":")[0];
}

function getTargetUsers(msg, args) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo
    || msg.message?.imageMessage?.contextInfo
    || msg.message?.videoMessage?.contextInfo
    || {};
  const mentioned = Array.isArray(ctx.mentionedJid) ? ctx.mentionedJid : [];
  if (mentioned.length > 0) return mentioned;
  if (ctx.participant) return [ctx.participant];
  const raw = (args[0] || "").replace(/[^0-9]/g, "");
  if (raw.length >= 8) {
    const norm = raw.startsWith("0") ? "62" + raw.slice(1) : raw;
    return [`${norm}@s.whatsapp.net`];
  }
  return [];
}

async function getGroupMeta(sock, jid) {
  const meta = await sock.groupMetadata(jid);
  const participants = meta.participants || [];
  const admins = participants.filter((p) => p.admin === "admin" || p.admin === "superadmin").map((p) => p.id);
  const botId = sock.user?.id ? formatNum(sock.user.id) + "@s.whatsapp.net" : "";
  const botIsAdmin = admins.some((a) => formatNum(a) === formatNum(botId));
  return { meta, participants, admins, botIsAdmin };
}

function isUserAdmin(admins, sender) {
  const s = formatNum(sender);
  return admins.some((a) => formatNum(a) === s);
}


export async function handleGroup50Passive(sock, msg) {
  const jid = msg?.key?.remoteJid;
  if (!jid || !jid.endsWith("@g.us") || msg?.key?.fromMe || !msg?.message) return false;
  const sender = msg.key?.participant || "";
  if (!sender) return false;

  const data = getGroupData(jid);
  data.stats.set(sender, (data.stats.get(sender) || 0) + 1);

  const text = (
    msg.message?.conversation
    || msg.message?.extendedTextMessage?.text
    || msg.message?.imageMessage?.caption
    || msg.message?.videoMessage?.caption
    || ""
  ).trim();

  if (data.afk.has(sender) && !text.toLowerCase().startsWith(".afk")) {
    const info = data.afk.get(sender);
    data.afk.delete(sender);
    const durMin = Math.max(1, Math.round((Date.now() - info.since) / 60000));
    await sock.sendMessage(jid, {
      text: `👋 @${formatNum(sender)} kembali online setelah AFK *${durMin} menit*.`,
      mentions: [sender]
    }, { quoted: msg }).catch(() => {});
  }

  const ctx = msg.message?.extendedTextMessage?.contextInfo || {};
  const mentioned = new Set([
    ...(Array.isArray(ctx.mentionedJid) ? ctx.mentionedJid : []),
    ...(ctx.participant ? [ctx.participant] : [])
  ]);
  for (const m of mentioned) {
    if (m !== sender && data.afk.has(m)) {
      const info = data.afk.get(m);
      await sock.sendMessage(jid, {
        text: `💤 @${formatNum(m)} sedang AFK.\n📝 Alasan: _${info.reason}_`,
        mentions: [m]
      }, { quoted: msg }).catch(() => {});
      break;
    }
  }

  
  if (data.antiviewonce) {
    const vo = msg.message?.viewOnceMessageV2?.message
      || msg.message?.viewOnceMessageV2Extension?.message
      || msg.message?.viewOnceMessage?.message;
    if (vo?.imageMessage || vo?.videoMessage) {
      try {
        const buf = await downloadMediaMessage({ message: vo }, "buffer", {});
        const cap = `👁️ *Anti-ViewOnce* dari @${formatNum(sender)}${(vo.imageMessage?.caption || vo.videoMessage?.caption) ? "\n📝 " + (vo.imageMessage?.caption || vo.videoMessage?.caption) : ""}`;
        if (vo.imageMessage) {
          await sock.sendMessage(jid, { image: buf, caption: cap, mentions: [sender] }, { quoted: msg });
        } else {
          await sock.sendMessage(jid, { video: buf, caption: cap, mentions: [sender] }, { quoted: msg });
        }
      } catch {}
    }
  }

  
  if (data.antispam) {
    const { botIsAdmin: __raidBotAdm } = await getGroupMeta(sock, jid).catch(() => ({ botIsAdmin: false }));
    if (await checkGroupAntiRaid(sock, jid, __raidBotAdm)) return true;
    const key = `${jid}:${sender}`;
    const now = Date.now();
    const rec = __spamWindow.get(key) || { count: 0, start: now };
    if (now - rec.start > 5000) {
      rec.count = 1;
      rec.start = now;
    } else {
      rec.count++;
    }
    __spamWindow.set(key, rec);
    if (__spamWindow.size > 1000) __spamWindow.clear();

    if (rec.count >= 6) {
      rec.count = 0;
      const { admins, botIsAdmin } = await getGroupMeta(sock, jid).catch(() => ({ admins: [], botIsAdmin: false }));
      if (!isUserAdmin(admins, sender)) {
        if (botIsAdmin) await sock.sendMessage(jid, { delete: msg.key }).catch(() => {});
        await sock.sendMessage(jid, {
          text: `🚨 *Anti-Spam:* Pelan-pelan kirim pesannya ya @${formatNum(sender)}!`,
          mentions: [sender]
        }).catch(() => {});
        return true;
      }
    }
  }

  if (data.muted.has(sender)) {
    await sock.sendMessage(jid, { delete: msg.key }).catch(() => {});
    return true;
  }

  if (data.antilink && /(https?:\/\/[^\s]+|chat\.whatsapp\.com\/[A-Za-z0-9]+)/i.test(text)) {
    const { admins, botIsAdmin } = await getGroupMeta(sock, jid).catch(() => ({ admins: [], botIsAdmin: false }));
    if (!isUserAdmin(admins, sender)) {
      if (botIsAdmin) await sock.sendMessage(jid, { delete: msg.key }).catch(() => {});
      await sock.sendMessage(jid, {
        text: `🚫 *Anti-Link Aktif!*\n@${formatNum(sender)}, dilarang mengirim tautan di grup ini.`,
        mentions: [sender]
      }).catch(() => {});
      return true;
    }
  }

  if (data.antitoxic && text) {
    const low = text.toLowerCase();
    const hit = [...data.badWords].find((w) => new RegExp(`\\b${w}\\b`, "i").test(low));
    if (hit) {
      const { admins, botIsAdmin } = await getGroupMeta(sock, jid).catch(() => ({ admins: [], botIsAdmin: false }));
      if (!isUserAdmin(admins, sender)) {
        if (botIsAdmin) await sock.sendMessage(jid, { delete: msg.key }).catch(() => {});
        await sock.sendMessage(jid, {
          text: `⚠️ *Anti-Toxic:* Jaga ketikan ya @${formatNum(sender)}!`,
          mentions: [sender]
        }).catch(() => {});
        return true;
      }
    }
  }

  return false;
}

export async function handleGroup50Command({ sock, msg, cmd, args, text, jid, sender, reply }) {
  if (!GROUP50_COMMANDS.includes(cmd)) return false;

  if (!jid.endsWith("@g.us")) {
    await reply("❌ Perintah ini hanya bisa digunakan di dalam *Grup WhatsApp*.");
    return true;
  }

  const sendMention = (txt, mentions = []) =>
    sock.sendMessage(jid, { text: txt, mentions }, { quoted: msg });

  const data = getGroupData(jid);
  const { meta, participants, admins, botIsAdmin } = await getGroupMeta(sock, jid);
  const senderIsAdmin = isUserAdmin(admins, sender);

  const adminOnly = new Set([
    "kick", "add", "promote", "demote", "tagall", "hidetag", "revoke",
    "setname", "setdesc", "setppgrup", "bukagrup", "tutupgrup", "lockinfo", "unlockinfo", "ephemeral",
    "antilink", "antitoxic", "antispam", "antiviewonce", "welcome", "setwelcome", "goodbye", "setgoodbye",
    "warn", "unwarn", "announce", "setrules", "pinpesan", "unpinpesan", "absen", "resetwarn",
    "bantag", "muteuser", "unmuteuser", "resetstats"
  ]);
  const needBotAdmin = new Set([
    "kick", "add", "promote", "demote", "revoke", "linkgrup",
    "setname", "setdesc", "setppgrup", "bukagrup", "tutupgrup", "lockinfo", "unlockinfo", "ephemeral"
  ]);

  if (adminOnly.has(cmd) && !senderIsAdmin) {
    await reply("🛡️ Khusus *Admin Grup* cuy!");
    return true;
  }
  if (needBotAdmin.has(cmd) && !botIsAdmin) {
    await reply("⚠️ Jadikan *ArabssBot* sebagai *Admin Grup* dulu agar fitur ini bisa berjalan.");
    return true;
  }

  switch (cmd) {
    case "kick": {
      const targets = getTargetUsers(msg, args);
      if (!targets.length) return await reply("Tag atau reply member yang mau di-kick. Contoh: *.kick @user*"), true;
      await sock.groupParticipantsUpdate(jid, targets, "remove");
      await sendMention(`👢 Berhasil mengeluarkan ${targets.map((t) => `@${formatNum(t)}`).join(", ")}.`, targets);
      return true;
    }

    case "add": {
      const targets = getTargetUsers(msg, args);
      if (!targets.length) return await reply("Masukkan nomor target. Contoh: *.add 6281234567890*"), true;
      await sock.groupParticipantsUpdate(jid, targets, "add");
      await sendMention(`➕ Permintaan tambah member dikirim ke ${targets.map((t) => `@${formatNum(t)}`).join(", ")}.`, targets);
      return true;
    }

    case "promote": {
      const targets = getTargetUsers(msg, args);
      if (!targets.length) return await reply("Tag atau reply member yang mau dijadikan admin."), true;
      await sock.groupParticipantsUpdate(jid, targets, "promote");
      await sendMention(`👑 ${targets.map((t) => `@${formatNum(t)}`).join(", ")} sekarang menjadi *Admin Grup*!`, targets);
      return true;
    }

    case "demote": {
      const targets = getTargetUsers(msg, args);
      if (!targets.length) return await reply("Tag atau reply admin yang mau diturunkan."), true;
      await sock.groupParticipantsUpdate(jid, targets, "demote");
      await sendMention(`📉 ${targets.map((t) => `@${formatNum(t)}`).join(", ")} diturunkan menjadi member biasa.`, targets);
      return true;
    }

    case "tagall": {
      const note = text || "Perhatian semuanya!";
      const mentions = participants.map((p) => p.id);
      const list = mentions.map((m, i) => `${i + 1}. @${formatNum(m)}`).join("\n");
      await sendMention(`📢 *TAG ALL — ${meta.subject}*\n📝 ${note}\n\n${list}`, mentions);
      return true;
    }

    case "hidetag": {
      const note = text || "📢 Pengumuman grup!";
      const mentions = participants.map((p) => p.id);
      await sock.sendMessage(jid, { text: note, mentions });
      return true;
    }

    case "listadmin": {
      const list = admins.map((a, i) => `${i + 1}. @${formatNum(a)}`).join("\n");
      await sendMention(`👑 *Daftar Admin (${admins.length})*\n\n${list}`, admins);
      return true;
    }

    case "listmember": {
      const total = participants.length;
      const slice = participants.slice(0, 30);
      const sample = slice.map((p, i) => `${i + 1}. @${formatNum(p.id)}${p.admin ? " 👑" : ""}`).join("\n");
      const extra = total > 30 ? `\n\n_...dan ${total - 30} member lainnya._` : "";
      await sendMention(`👥 *Member ${meta.subject} (${total})*\n\n${sample}${extra}`, slice.map((p) => p.id));
      return true;
    }

    case "tagadmin": {
      const note = text || "Butuh bantuan admin di grup!";
      await sendMention(`🛡️ *Panggilan Admin*\n📝 ${note}\n\n${admins.map((a) => `• @${formatNum(a)}`).join("\n")}`, admins);
      return true;
    }

    case "revoke": {
      const code = await sock.groupRevokeInvite(jid);
      await reply(`🔄 Link grup berhasil di-reset!\n🔗 https://chat.whatsapp.com/${code}`);
      return true;
    }

    case "linkgrup": {
      const code = await sock.groupInviteCode(jid);
      await reply(`🔗 *Link Invite ${meta.subject}:*\nhttps://chat.whatsapp.com/${code}`);
      return true;
    }

    case "infogrup": {
      const created = meta.creation ? new Date(meta.creation * 1000).toLocaleDateString("id-ID") : "-";
      const owner = meta.owner ? `@${formatNum(meta.owner)}` : "-";
      const info = [
        `🏷️ *INFO GRUP*`,
        `• Nama: *${meta.subject}*`,
        `• Owner: ${owner}`,
        `• Dibuat: ${created}`,
        `• Total Member: *${participants.length}* (${admins.length} Admin)`,
        `• Mode Chat: ${meta.announce ? "🔒 Hanya Admin" : "🔓 Semua Member"}`,
        `• Edit Info: ${meta.restrict ? "🔒 Hanya Admin" : "🔓 Semua Member"}`,
        `• Anti-Link: ${data.antilink ? "✅ ON" : "❌ OFF"} | Anti-Toxic: ${data.antitoxic ? "✅ ON" : "❌ OFF"}`,
        `• Welcome: ${data.welcome ? "✅ ON" : "❌ OFF"} | Goodbye: ${data.goodbye ? "✅ ON" : "❌ OFF"}`,
        `\n📝 *Deskripsi:*\n${meta.desc || "_Belum ada deskripsi_"}`
      ].join("\n");
      await sendMention(info, meta.owner ? [meta.owner] : []);
      return true;
    }

    case "setname": {
      if (!text) return await reply("Masukkan nama grup baru. Contoh: *.setname Komunitas Arabss*"), true;
      await sock.groupUpdateSubject(jid, text.slice(0, 100));
      await reply(`✏️ Nama grup diubah menjadi *${text.slice(0, 100)}*.`);
      return true;
    }

    case "setdesc": {
      if (!text) return await reply("Masukkan deskripsi grup baru."), true;
      await sock.groupUpdateDescription(jid, text);
      await reply("✅ Deskripsi grup berhasil diperbarui.");
      return true;
    }

    case "setppgrup": {
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const targetMsg = quoted?.imageMessage ? { message: quoted } : (msg.message?.imageMessage ? msg : null);
      if (!targetMsg) return await reply("Kirim atau reply gambar dengan caption *.setppgrup*."), true;
      const buf = await downloadMediaMessage(targetMsg, "buffer", {});
      await sock.updateProfilePicture(jid, buf);
      await reply("🖼️ Foto profil grup berhasil diganti!");
      return true;
    }

    case "bukagrup": {
      await sock.groupSettingUpdate(jid, "not_announcement");
      await reply("🔓 Grup *dibuka*! Semua member sekarang bisa mengirim pesan.");
      return true;
    }

    case "tutupgrup": {
      await sock.groupSettingUpdate(jid, "announcement");
      await reply("🔒 Grup *ditutup*! Hanya admin yang bisa mengirim pesan.");
      return true;
    }

    case "lockinfo": {
      await sock.groupSettingUpdate(jid, "locked");
      await reply("🔒 Pengaturan edit info grup sekarang *dikunci* (hanya admin).");
      return true;
    }

    case "unlockinfo": {
      await sock.groupSettingUpdate(jid, "unlocked");
      await reply("🔓 Pengaturan edit info grup sekarang *terbuka* untuk semua member.");
      return true;
    }

    case "ephemeral": {
      const opt = (args[0] || "").toLowerCase();
      const map = { off: 0, "0": 0, "24j": 86400, "24h": 86400, "7h": 604800, "7d": 604800, "90h": 7776000, "90d": 7776000 };
      if (!(opt in map)) return await reply("Pilih durasi pesan sementara: *.ephemeral off | 24j | 7h | 90h*"), true;
      await sock.groupToggleEphemeral(jid, map[opt]);
      await reply(`⏳ Pesan sementara diatur ke: *${opt === "off" || opt === "0" ? "Nonaktif" : opt}*.`);
      return true;
    }

    case "antilink":
    case "antitoxic":
    case "antispam":
    case "antiviewonce":
    case "welcome":
    case "goodbye": {
      const mode = (args[0] || "").toLowerCase();
      if (mode === "on") data[cmd] = true;
      else if (mode === "off") data[cmd] = false;
      else data[cmd] = !data[cmd];
      await reply(`⚙️ Fitur *${cmd.toUpperCase()}* sekarang: ${data[cmd] ? "✅ *AKTIF*" : "❌ *NONAKTIF*"}`);
      return true;
    }

    case "setwelcome": {
      if (!text) return await reply("Contoh: *.setwelcome Halo {user}, selamat datang di {group}!*"), true;
      data.welcomeText = text;
      data.welcome = true;
      await reply(`✅ Teks *Welcome* diperbarui & diaktifkan:\n_${text}_`);
      return true;
    }

    case "setgoodbye": {
      if (!text) return await reply("Contoh: *.setgoodbye Dadah {user}, hati-hati di jalan!*"), true;
      data.goodbyeText = text;
      data.goodbye = true;
      await reply(`✅ Teks *Goodbye* diperbarui & diaktifkan:\n_${text}_`);
      return true;
    }

    case "warn": {
      const targets = getTargetUsers(msg, args);
      if (!targets.length) return await reply("Tag atau reply member yang mau diberi warn."), true;
      const target = targets[0];
      const next = (data.warns.get(target) || 0) + 1;
      data.warns.set(target, next);
      if (next >= 3 && botIsAdmin && !isUserAdmin(admins, target)) {
        data.warns.delete(target);
        await sock.groupParticipantsUpdate(jid, [target], "remove").catch(() => {});
        await sendMention(`🚨 @${formatNum(target)} mencapai *3/3 Warn* dan otomatis dikeluarkan dari grup!`, [target]);
      } else {
        await sendMention(`⚠️ @${formatNum(target)} mendapat peringatan (*${next}/3 Warn*).`, [target]);
      }
      return true;
    }

    case "unwarn": {
      const targets = getTargetUsers(msg, args);
      if (!targets.length) return await reply("Tag atau reply member yang mau dikurangi warn-nya."), true;
      const target = targets[0];
      const cur = data.warns.get(target) || 0;
      const next = Math.max(0, cur - 1);
      if (next === 0) data.warns.delete(target);
      else data.warns.set(target, next);
      await sendMention(`✅ Warn @${formatNum(target)} dikurangi menjadi *${next}/3*.`, [target]);
      return true;
    }

    case "poll": {
      const parts = text.split("|").map((s) => s.trim()).filter(Boolean);
      if (parts.length < 3) return await reply("Format: *.poll Judul Polling | Opsi 1 | Opsi 2 | Opsi 3*"), true;
      await sock.sendMessage(jid, {
        poll: { name: parts[0], values: parts.slice(1, 13), selectableCount: 1 }
      });
      return true;
    }

    case "announce": {
      if (!text) return await reply("Contoh: *.announce Malam ini jam 20.00 ada rapat!*"), true;
      const mentions = participants.map((p) => p.id);
      await sock.sendMessage(jid, {
        text: `📣 *PENGUMUMAN RESMI — ${meta.subject}*\n━━━━━━━━━━━━━━━━━━\n${text}\n━━━━━━━━━━━━━━━━━━\n_Oleh: @${formatNum(sender)}_`,
        mentions
      });
      return true;
    }

    case "rules": {
      await reply(`📜 *PERATURAN GRUP — ${meta.subject}*\n\n${data.rules}`);
      return true;
    }

    case "setrules": {
      if (!text) return await reply("Masukkan isi peraturan baru grup."), true;
      data.rules = text;
      await reply("✅ Peraturan grup berhasil disimpan! Ketik *.rules* untuk melihat.");
      return true;
    }

    case "pinpesan": {
      const qm = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const quotedText = qm?.conversation || qm?.extendedTextMessage?.text;
      const content = text || quotedText;
      if (!content) return await reply("Reply pesan atau ketik teks: *.pinpesan Catatan penting*"), true;
      data.pinnedNote = { text: content, by: sender, ts: new Date().toLocaleString("id-ID") };
      await reply("📌 Pesan berhasil di-pin! Ketik *.cekpin* untuk membacanya.");
      return true;
    }

    case "cekpin": {
      if (!data.pinnedNote) return await reply("📌 Belum ada pesan yang di-pin di grup ini.");
      await sendMention(`📌 *PINNED NOTE*\n\n${data.pinnedNote.text}\n\n_Disematkan oleh @${formatNum(data.pinnedNote.by)} (${data.pinnedNote.ts})_`, [data.pinnedNote.by]);
      return true;
    }

    case "unpinpesan": {
      data.pinnedNote = null;
      await reply("🗑️ Pin pesan grup telah dihapus.");
      return true;
    }

    case "absen": {
      const sub = (args[0] || "").toLowerCase();
      if (sub === "tutup" || sub === "stop") {
        data.absen.active = false;
        await reply("🛑 Sesi absensi grup telah ditutup.");
        return true;
      }
      data.absen = { active: true, topic: text || "Absensi Harian Grup", list: new Map() };
      await reply(`📝 *ABSENSI DIBUKA!*\n📌 Topik: *${data.absen.topic}*\n\nKetik *.hadir* untuk mengisi daftar hadir.`);
      return true;
    }

    case "hadir": {
      if (!data.absen.active) return await reply("⚠️ Tidak ada sesi absensi aktif. Minta admin ketik *.absen* dulu.");
      if (data.absen.list.has(sender)) return await reply("✅ Kamu sudah tercatat hadir sebelumnya!");
      data.absen.list.set(sender, new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
      await sendMention(`✅ @${formatNum(sender)} tercatat *HADIR* (${data.absen.list.size} orang).`, [sender]);
      return true;
    }

    case "cekabsen": {
      if (!data.absen.list.size) return await reply(`📋 *${data.absen.topic || "Absensi"}*\nBelum ada yang mengisi absen.`);
      const entries = [...data.absen.list.entries()];
      const list = entries.map(([u, t], i) => `${i + 1}. @${formatNum(u)} — _${t}_`).join("\n");
      await sendMention(`📋 *REKAP ABSENSI: ${data.absen.topic}*\nTotal Hadir: *${entries.length}*\n\n${list}`, entries.map(([u]) => u));
      return true;
    }

    case "afk": {
      const reason = text || "Tanpa alasan";
      data.afk.set(sender, { reason, since: Date.now() });
      await sendMention(`💤 @${formatNum(sender)} sekarang *AFK*.\n📝 Alasan: _${reason}_`, [sender]);
      return true;
    }

    case "listafk": {
      if (!data.afk.size) return await reply("✨ Tidak ada member yang sedang AFK saat ini.");
      const entries = [...data.afk.entries()];
      const list = entries.map(([u, info], i) => `${i + 1}. @${formatNum(u)} — _${info.reason}_`).join("\n");
      await sendMention(`💤 *Member Sedang AFK (${entries.length})*\n\n${list}`, entries.map(([u]) => u));
      return true;
    }

    case "cekwarn": {
      const targets = getTargetUsers(msg, args);
      const target = targets[0] || sender;
      const count = data.warns.get(target) || 0;
      await sendMention(`⚠️ Status Warn @${formatNum(target)}: *${count}/3*`, [target]);
      return true;
    }

    case "resetwarn": {
      data.warns.clear();
      await reply("🧹 Semua catatan warn member di grup ini telah di-reset.");
      return true;
    }

    case "bantag": {
      const sub = (args[0] || "list").toLowerCase();
      const word = args.slice(1).join(" ").toLowerCase().trim();
      if (sub === "add" && word) {
        data.badWords.add(word);
        await reply(`🚫 Kata *"${word}"* ditambahkan ke daftar filter anti-toxic.`);
      } else if (sub === "del" && word) {
        data.badWords.delete(word);
        await reply(`✅ Kata *"${word}"* dihapus dari daftar filter.`);
      } else {
        await reply(`🤬 *Daftar Kata Terlarang (${data.badWords.size}):*\n${[...data.badWords].map((w) => `• ${w}`).join("\n")}\n\nGunakan: *.bantag add <kata>* atau *.bantag del <kata>*`);
      }
      return true;
    }

    case "muteuser": {
      const targets = getTargetUsers(msg, args);
      if (!targets.length) return await reply("Tag atau reply member yang mau di-mute."), true;
      targets.forEach((t) => data.muted.add(t));
      await sendMention(`🔇 ${targets.map((t) => `@${formatNum(t)}`).join(", ")} telah *di-mute* oleh admin.`, targets);
      return true;
    }

    case "unmuteuser": {
      const targets = getTargetUsers(msg, args);
      if (!targets.length) return await reply("Tag atau reply member yang mau di-unmute."), true;
      targets.forEach((t) => data.muted.delete(t));
      await sendMention(`🔊 ${targets.map((t) => `@${formatNum(t)}`).join(", ")} sekarang bisa chat kembali.`, targets);
      return true;
    }

    case "listmute": {
      if (!data.muted.size) return await reply("🔊 Tidak ada member yang sedang di-mute.");
      const list = [...data.muted];
      await sendMention(`🔇 *Member Di-Mute (${list.length})*\n\n${list.map((u, i) => `${i + 1}. @${formatNum(u)}`).join("\n")}`, list);
      return true;
    }

    case "grupstats": {
      if (!data.stats.size) return await reply("📊 Belum ada data aktivitas pesan yang tercatat di sesi ini.");
      const sorted = [...data.stats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
      const totalMsg = [...data.stats.values()].reduce((a, b) => a + b, 0);
      const list = sorted.map(([u, c], i) => `${i + 1}. @${formatNum(u)} — *${c}* pesan`).join("\n");
      await sendMention(`📊 *TOP AKTIVITAS GRUP (${totalMsg} pesan)*\n\n${list}`, sorted.map(([u]) => u));
      return true;
    }

    case "resetstats": {
      data.stats.clear();
      await reply("🧹 Statistik aktivitas chat grup telah di-reset.");
      return true;
    }
  }

  return false;
}
