import { loadBotConfig } from "./bot-config.js";
import { heavyQueue } from "./task-queue.js";
import { handleAi50Command } from "../commands/ai50.js";

const smartCooldown = new Map();

function numOnly(jid) {
  return String(jid || "").split("@")[0].split(":")[0].replace(/[^0-9]/g, "");
}

export async function handleSmartChat(sock, msg) {
  try {
    if (!msg?.message || msg?.key?.fromMe) return false;
    if (process.env.SMART_CHAT === "false") return false;

    const cfg = loadBotConfig();
    if (cfg.mode === "self") return false;

    const jid = msg.key?.remoteJid;
    if (!jid) return false;

    const rawText = (
      msg.message?.conversation
      || msg.message?.extendedTextMessage?.text
      || ""
    ).trim();
    if (!rawText) return false;

    const prefixes = String(cfg.prefix || ".").split(",").map((p) => p.trim()).filter(Boolean);
    if (prefixes.some((p) => rawText.startsWith(p))) return false;

    const botNum = numOnly(sock?.user?.id);
    if (!botNum) return false;

    const ctx = msg.message?.extendedTextMessage?.contextInfo || {};
    const repliedToBot = ctx.participant && numOnly(ctx.participant) === botNum;
    const mentionedBot = Array.isArray(ctx.mentionedJid) && ctx.mentionedJid.some((j) => numOnly(j) === botNum);
    if (!repliedToBot && !mentionedBot) return false;

    const sender = msg.key?.participant || jid;
    const sNum = numOnly(sender);
    const now = Date.now();
    if ((smartCooldown.get(sNum) || 0) > now) return false;
    smartCooldown.set(sNum, now + 4000);
    if (smartCooldown.size > 500) smartCooldown.clear();

    const cleanText = rawText.replace(new RegExp(`@${botNum}`, "g"), "").trim() || "Halo!";
    const reply = (txt) => sock.sendMessage(jid, { text: txt }, { quoted: msg });

    await heavyQueue.run(() =>
      handleAi50Command({ sock, msg, cmd: "ai", args: [], text: cleanText, jid, reply })
    );
    return true;
  } catch {
    return false;
  }
}
