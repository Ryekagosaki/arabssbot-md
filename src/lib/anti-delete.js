const msgCache = new Map();

export async function handleAntiDelete(sock, msg) {
  try {
    if (!msg?.message || msg?.key?.fromMe) return;
    const jid = msg.key?.remoteJid;
    if (!jid) return;

    const proto = msg.message?.protocolMessage;
    if (proto && (proto.type === 0 || proto.type === "REVOKE") && proto.key?.id) {
      if (process.env.ANTI_DELETE !== "true") return;
      const saved = msgCache.get(proto.key.id);
      if (!saved) return;
      msgCache.delete(proto.key.id);
      const num = String(saved.sender || "").split("@")[0].split(":")[0];
      await sock.sendMessage(jid, {
        text: `🕵️ *Anti-Delete* (@${num}):\n${saved.text}`,
        mentions: saved.sender ? [saved.sender] : []
      }).catch(() => {});
      return;
    }

    const txt = (
      msg.message?.conversation
      || msg.message?.extendedTextMessage?.text
      || msg.message?.imageMessage?.caption
      || msg.message?.videoMessage?.caption
      || ""
    ).trim();

    if (txt && msg.key?.id) {
      if (msgCache.size > 200) {
        const first = msgCache.keys().next().value;
        if (first !== undefined) msgCache.delete(first);
      }
      msgCache.set(msg.key.id, {
        sender: msg.key?.participant || jid,
        text: txt.slice(0, 1000)
      });
    }
  } catch {}
}
