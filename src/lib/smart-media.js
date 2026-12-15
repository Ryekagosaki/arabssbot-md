import { downloadMediaMessage } from "@rexxhayanasi/elaina-baileys";
import { imageToWebpSticker } from "./media.js";
import { heavyQueue } from "./task-queue.js";

export async function handleSmartMedia(sock, msg) {
  try {
    if (!msg?.message || msg?.key?.fromMe) return false;
    if (process.env.SMART_MEDIA === "false") return false;

    const img = msg.message?.imageMessage;
    if (!img) return false;

    const cap = String(img.caption || "").trim().toLowerCase();
    if (!/^(stiker|sticker|jadikan stiker|buat stiker)$/.test(cap)) return false;

    const jid = msg.key?.remoteJid;
    if (!jid) return false;

    await heavyQueue.run(async () => {
      const buf = await downloadMediaMessage(msg, "buffer", {});
      const webp = await imageToWebpSticker(buf, { pack: "ArabssBot MD", author: "SmartSticker" });
      await sock.sendMessage(jid, { sticker: webp }, { quoted: msg });
    });
    return true;
  } catch {
    return false;
  }
}
