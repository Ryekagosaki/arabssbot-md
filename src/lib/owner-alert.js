let lastAlertAt = 0;

export async function notifyOwnerAlert(sock, cfg, scope, err) {
  try {
    const now = Date.now();
    if (now - lastAlertAt < 5 * 60 * 1000) return;
    lastAlertAt = now;

    const rawOwner = cfg?.ownerNumbers?.[0] || String(sock?.user?.id || "").split("@")[0].split(":")[0];
    const num = String(rawOwner || "").replace(/[^0-9]/g, "");
    if (!num || !sock?.sendMessage) return;

    const msg = String(err?.message || err || "Unknown error").slice(0, 300);
    await sock.sendMessage(`${num}@s.whatsapp.net`, {
      text: `🚨 *PROD ALERT [${scope}]*\n🕒 ${new Date().toLocaleTimeString("id-ID")}\n⚠️ ${msg}`
    }).catch(() => {});
  } catch {}
}
