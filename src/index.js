import { startHealthServer } from "./lib/health-server.js";
import { startAutoScheduler } from "./lib/auto-scheduler.js";
import { handleSmartMedia } from "./lib/smart-media.js";
import { handleAntiDelete } from "./lib/anti-delete.js";
import { resetReconnectBackoff, nextReconnectDelayMs } from "./lib/reconnect-guard.js";
import { handleSmartChat } from "./lib/smart-chat.js";
import { checkMemoryAndClean } from "./lib/mem-guard.js";
import { createLocalSnapshot } from "./lib/atomic-fs.js";
import { handleGroup50Passive, getGroupData, flushGroupStoreNow } from "./commands/group50.js";
import { getMetricsSnapshot } from "./lib/prod-metrics.js";
import { logProd } from "./lib/prod-logger.js";
import __fs from "node:fs";
import __os from "node:os";
import __path from "node:path";
import { loadBotConfig, hydrateEnvFromConfig } from "./lib/bot-config.js";
hydrateEnvFromConfig();
import { printBanner, logRow } from "./lib/logger.js";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  normalizeMessageContent,
  useMultiFileAuthState,
} from "@rexxhayanasi/elaina-baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { config, normalizePhone } from "./config.js";
import { handleCommand, MENU_CATEGORIES } from "./commands/registry.js";

// Lacak ID pesan yang dikirim bot agar tidak membalas pesan sendiri (anti infinite loop)
const sentMessageIds = new Set();
function trackSentId(id) {
  sentMessageIds.add(id);
  if (sentMessageIds.size > 500) {
    const first = sentMessageIds.values().next().value;
    sentMessageIds.delete(first);
  }
}

function extractBody(m) {
  if (!m) return "";

  if (m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson) {
    try {
      const parsed = JSON.parse(m.interactiveResponseMessage.nativeFlowResponseMessage.paramsJson);
      if (parsed?.id) return String(parsed.id);
    } catch {
      // ignore
    }
  }
  if (m.buttonsResponseMessage?.selectedButtonId) {
    return m.buttonsResponseMessage.selectedButtonId;
  }
  if (m.listResponseMessage?.singleSelectReply?.selectedRowId) {
    return m.listResponseMessage.singleSelectReply.selectedRowId;
  }
  if (m.templateButtonReplyMessage?.selectedId) {
    return m.templateButtonReplyMessage.selectedId;
  }

  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    ""
  );
}

let cachedPairingPhone = config.pairingNumber;

let channelFollowed = false;
async function startBot() {
  const authDir = process.env.AUTH_DIR || "./session";
  __fs.mkdirSync(authDir, { recursive: true });
  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));

  const useQr = process.argv.includes("--qr");
  const needPairing = !useQr && !state.creds.registered;

  // Minta nomor HP SEBELUM socket dibuat agar tidak timeout / error 409
  if (needPairing && !cachedPairingPhone) {
    if (process.env.TENANT_ID) {
      console.error("❌ TENANT_MODE: PAIRING_PHONE/PAIRING_NUMBER kosong. Tidak bisa buka readline di mode non-interaktif (TENANT_ID diset).");
      process.exit(1);
    }
    const rl = readline.createInterface({ input, output });
    const raw = await rl.question(
      "\n📱 Masukkan nomor WhatsApp Bot untuk Pairing Code (cth: 6281234567890): "
    );
    rl.close();
    cachedPairingPhone = normalizePhone(raw);
    if (!cachedPairingPhone || cachedPairingPhone.length < 10) {
      console.error("❌ Nomor tidak valid! Jalankan ulang dan masukkan nomor format 628xxxx.");
      process.exit(1);
    }
  }

  const sock = makeWASocket({
    auth: state,
    version,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    browser: Browsers.ubuntu("Chrome"),
  });

  sock.ev.on("creds.update", saveCreds);

  let pairingRequested = false;

  globalThis.__activeSock = sock;
  sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
    // Minta Pairing Code tepat saat server mengirim sinyal siap pairing (event qr)
    if (qr && needPairing && !pairingRequested) {
      pairingRequested = true;
      setTimeout(async () => {
        try {
          console.log(`\n⏳ Meminta Pairing Code untuk ${cachedPairingPhone}...`);
          const code = await sock.requestPairingCode(cachedPairingPhone);
          console.log("========================================");
          console.log(`🔐 KODE PAIRING KAMU: ${code}`);
          console.log("========================================");
          console.log("Buka WhatsApp > Perangkat Tertaut > Tautkan dengan nomor telepon > Masukkan kode di atas.\n");
        } catch (err) {
          console.error("❌ Gagal meminta Pairing Code:", err?.message || err);
          pairingRequested = false;
        }
      }, 1500);
      return;
    }

    if (qr && useQr) {
      console.log("\n📸 Scan QR Code berikut dengan WhatsApp:\n");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      resetReconnectBackoff();
      console.log("[WS] Connection open - Bot connected");
      const totalCmds = MENU_CATEGORIES.reduce((a, c) => a + c.commands.length, 0);
      printBanner(totalCmds);
      logRow("SYS", "engine.init", "⚙ System", "Baileys WS", 120);
      logRow("READY", "bot.listen", "⚙ System", config.botName, 2);
      if (!channelFollowed) {
        channelFollowed = true;
        setTimeout(async () => {
          try {
            const meta = await sock.newsletterMetadata("invite", (loadBotConfig().channelInvite || "0029VbDwvUnAojZ1I2fsK41C"));
            if (meta?.id) {
              await sock.newsletterFollow(meta.id);
              logRow("SYS", "channel.join", "⚙ System", (meta.name || "Arabss Channel").slice(0, 18), 15);
            }
          } catch {}
        }, 2500);
      }
    }

    if (connection === "close") {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      logRow("WARN", "ws.close", "⚠ Guard", "Code " + statusCode, 0);
      if (shouldReconnect) {
        const delay = typeof nextReconnectDelayMs === "function" ? nextReconnectDelayMs() : 2500;
        setTimeout(() => startBot().catch((e) => console.error("[WS] reconnect error:", e?.message || e)), delay);
      } else {
        console.log("❌ Sesi logout. Hapus folder ./session lalu jalankan ulang.");
      }
    }
  });

  
  sock.ev.on("call", async (calls) => {
    try {
      if (!loadBotConfig().antiCall) return;
      for (const c of calls) {
        if (c.status === "offer" && c.id && c.from) {
          await sock.rejectCall(c.id, c.from).catch(() => {});
        }
      }
    } catch {}
  });

  
  sock.ev.on("group-participants.update", async (ev) => {
    try {
      const { id, participants, action } = ev || {};
      if (!id || !participants?.length) return;
      const data = getGroupData(id);
      if (action === "add" && data.welcome) {
        const meta = await sock.groupMetadata(id).catch(() => ({ subject: "Grup" }));
        for (const p of participants) {
          const txt = data.welcomeText
            .replace(/\{user\}/gi, `@${String(p).split("@")[0]}`)
            .replace(/\{group\}/gi, meta.subject || "Grup");
          await sock.sendMessage(id, { text: txt, mentions: [p] }).catch(() => {});
        }
      } else if (action === "remove" && data.goodbye) {
        const meta = await sock.groupMetadata(id).catch(() => ({ subject: "Grup" }));
        for (const p of participants) {
          const txt = data.goodbyeText
            .replace(/\{user\}/gi, `@${String(p).split("@")[0]}`)
            .replace(/\{group\}/gi, meta.subject || "Grup");
          await sock.sendMessage(id, { text: txt, mentions: [p] }).catch(() => {});
        }
      }
    } catch {}
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    globalThis.__lastSocketEventAt = Date.now();
    if (type !== "notify") return;
    for (const msg of messages) {
      const __ts = Number(msg?.messageTimestamp || 0);
      const __msgAgeSec = __ts ? (Date.now() / 1000 - __ts) : 0;
      if (__msgAgeSec > 120) continue;
      try { if (await handleGroup50Passive(sock, msg)) continue; } catch {}
      try { await handleAntiDelete(sock, msg); } catch {}
      try { if (await handleSmartChat(sock, msg)) continue; } catch {}
      try { if (await handleSmartMedia(sock, msg)) continue; } catch {}
      if (!msg.message) continue;
      if (msg.key.remoteJid === "status@broadcast") continue;
      if (msg.key.id && sentMessageIds.has(msg.key.id)) continue;

      const normalized = normalizeMessageContent(msg.message);
      if (!normalized) continue;

      const body = extractBody(normalized).trim();
      if (!body) continue;

      await handleCommand(sock, msg, normalized, body, trackSentId);
    }
  });
}

startBot();

// Mekanisme pengingat perpanjangan via stdin (dipanggil orchestrator POST /notify).
// Hanya aktif untuk tenant default (worker Sewa Bot nomor owner).
if (process.env.TENANT_ID === "default") {
  (function installStdinReminder() {
    let buf = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      buf += chunk;
      let idx;
      while ((idx = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line) continue;
        try {
          const msg = JSON.parse(line);
          if (msg && msg.type === "REMINDER" && msg.to && msg.text) {
            void sendReminder(String(msg.to), String(msg.text));
          }
        } catch (err) {
          console.warn('[stdin-reminder] baris stdin tidak valid:', err?.message || err);
        }
      }
    });
  })();
}

async function sendReminder(to, text) {
  try {
    const jid = String(to).includes("@") ? String(to) : `${String(to).replace(/[^0-9]/g, "")}@s.whatsapp.net`;
    if (!jid) return;
    const sock = globalThis.__activeSock;
    if (sock?.ws?.readyState === 1) {
      await sock.sendMessage(jid, { text }).catch(() => {});
    }
  } catch (err) {
    console.warn('[reminder] gagal kirim pesan pengingat:', err?.message || err);
  }
}


const __tempCleanupTimer = setInterval(() => {
  try {
    const tmp = __os.tmpdir();
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const f of __fs.readdirSync(tmp)) {
      if (f.startsWith("arabs-") || f.startsWith("elaina-") || f.startsWith("code2vid")) {
        const p = __path.join(tmp, f);
        if (__fs.statSync(p).mtimeMs < cutoff) __fs.rmSync(p, { recursive: true, force: true });
      }
    }
  } catch {}
}, 60 * 60 * 1000);
__tempCleanupTimer.unref?.();


const __prodGuardsInstalled = true;
if (!globalThis.__arabsProdHandlers) {
  globalThis.__arabsProdHandlers = true;
  logProd("INFO", "BOOT", `ArabssBot MD started (Node ${process.version})`);

  process.on("unhandledRejection", (err) => {
    const msg = err?.stack || err?.message || String(err);
    logProd("ERROR", "UnhandledRejection", msg);
    console.error("[PROD][UnhandledRejection]", err?.message || err);
  });

  process.on("uncaughtException", (err) => {
    const msg = err?.stack || err?.message || String(err);
    logProd("ERROR", "UncaughtException", msg);
    console.error("[PROD][UncaughtException]", err?.message || err);
  });

  const __gracefulStop = (sig) => {
    logProd("INFO", "SHUTDOWN", `Received ${sig}, closing socket cleanly`);
    console.log(`\n🛑 Menerima ${sig}, menutup sesi WhatsApp dengan aman...`);
    try { flushGroupStoreNow(); } catch {}
    try { createLocalSnapshot(); } catch {}
    try { globalThis.__activeSock?.end?.(undefined); } catch {}
    setTimeout(() => process.exit(0), 600);
  };
  process.once("SIGINT", () => __gracefulStop("SIGINT"));
  process.once("SIGTERM", () => __gracefulStop("SIGTERM"));

  const __memWatch = setInterval(() => {
    const { rssMb } = checkMemoryAndClean();
    if (rssMb > 420) {
      logProd("WARN", "MEMORY", `High RSS detected: ${rssMb} MB`);
    }
  }, 10 * 60 * 1000);
  __memWatch.unref?.();
}


const __healthTimer = setInterval(() => {
  try {
    const m = getMetricsSnapshot();
    logProd("INFO", "HEALTH", `uptime=${m.upMin}m cmds=${m.totalCommands} errs=${m.totalErrors} rss=${m.rssMb}MB top=[${m.top}]`);
  } catch {}
}, 60 * 60 * 1000);
__healthTimer.unref?.();


createLocalSnapshot();
const __snapTimer = setInterval(createLocalSnapshot, 6 * 60 * 60 * 1000);
__snapTimer.unref?.();


globalThis.__lastSocketEventAt = Date.now();
const __socketWatchdog = setInterval(() => {
  try {
    const idleMs = Date.now() - (globalThis.__lastSocketEventAt || Date.now());
    if (idleMs > 25 * 60 * 1000 && globalThis.__activeSock?.ws?.readyState === 1) {
      logProd("WARN", "WATCHDOG", `Socket idle ${Math.round(idleMs / 60000)}m, memicu reconnect bersih`);
      globalThis.__lastSocketEventAt = Date.now();
      globalThis.__activeSock.end(new Error("Watchdog reconnect"));
    }
  } catch {}
}, 5 * 60 * 1000);
__socketWatchdog.unref?.();

startAutoScheduler();

if (!process.env.TENANT_ID || process.env.TENANT_ID === "default") {
  startHealthServer();
}
