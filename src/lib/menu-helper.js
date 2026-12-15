import { Button, ButtonV2 } from "@rexxhayanasi/elaina-baileys";

export function getWibGreeting() {
  const hour = (new Date().getUTCHours() + 7) % 24;
  if (hour >= 4 && hour < 11) return "Selamat Pagi ☀️";
  if (hour >= 11 && hour < 15) return "Selamat Siang 🌤️";
  if (hour >= 15 && hour < 18) return "Selamat Sore 🌅";
  return "Selamat Malam 🌙";
}

export async function sendButtonMenu(sock, jid, { title, body, footer, buttons }, quoted, trackSentId) {
  const botTitle = title || "⚡ ᴀʀᴀʙssʙᴏᴛ ᴍᴅ";
  const footerText = footer || "◈ ArabssBot MD • Crafted by Arabss Official";

  try {
    if (buttons.length > 3) {
      try {
        const sent = await sock.sendMessage(
          jid,
          {
            text: body,
            footer: footerText,
            title: botTitle,
            buttonText: "📂 BUKA DAFTAR MENU",
            sections: [
              {
                title: "⚡ ᴀʀᴀʙssʙᴏᴛ ᴍᴅ • ᴅᴀғᴛᴀʀ ᴍᴇɴᴜ",
                rows: buttons.map((b, i) => ({
                  title: `${String(i + 1).padStart(2, "0")}. ${b.text}`,
                  rowId: b.id,
                  description: b.desc || `Ketuk untuk membuka ${b.text}`,
                })),
              },
            ],
          },
          { quoted }
        );
        if (sent?.key?.id && trackSentId) trackSentId(sent.key.id);
        return sent;
      } catch {
        const btn = new Button(sock).setTitle(botTitle).setBody(body).setFooter(footerText);
        if (typeof btn.addSelection === "function") {
          btn.addSelection("📂 BUKA DAFTAR MENU", [
            {
              title: "⚡ Daftar Menu",
              rows: buttons.map((b, i) => ({ title: `${String(i + 1).padStart(2, "0")}. ${b.text}`, id: b.id })),
            },
          ]);
        } else {
          buttons.slice(0, 3).forEach((b) => btn.addButton(b.text, b.id));
        }
        const sent = await btn.send(jid, { quoted });
        if (sent?.key?.id && trackSentId) trackSentId(sent.key.id);
        return sent;
      }
    }

    if (typeof ButtonV2 === "function") {
      const btn2 = new ButtonV2(sock).setBody(body).setFooter(footerText);
      buttons.slice(0, 3).forEach((b) => btn2.addButton(b.text, b.id));
      const sent = await btn2.send(jid, { quoted });
      if (sent?.key?.id && trackSentId) trackSentId(sent.key.id);
      return sent;
    }

    const sent = await sock.sendMessage(
      jid,
      {
        text: body,
        footer: footerText,
        buttons: buttons.slice(0, 3).map((b) => ({
          buttonId: b.id,
          buttonText: { displayText: b.text },
          type: 1,
        })),
        headerType: 1,
      },
      { quoted }
    );
    if (sent?.key?.id && trackSentId) trackSentId(sent.key.id);
    return sent;
  } catch (err) {
    console.error("[MENU FALLBACK]", err?.message || err);
    const listFallback = buttons.map((b, i) => `▸ *${String(i + 1).padStart(2, "0")}.* ${b.text} → ${b.id}`).join("\n");
    const sent = await sock.sendMessage(
      jid,
      { text: `${body}\n\n${listFallback}\n\n_${footerText}_` },
      { quoted }
    );
    if (sent?.key?.id && trackSentId) trackSentId(sent.key.id);
    return sent;
  }
}
