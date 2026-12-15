import { loadBotConfig } from "./bot-config.js";
import { getMetricsSnapshot } from "./prod-metrics.js";

let lastDigestDay = "";

export function startAutoScheduler() {
  const timer = setInterval(async () => {
    try {
      if (process.env.DAILY_DIGEST !== "true") return;
      const now = new Date();
      const day = now.toISOString().slice(0, 10);
      if (now.getHours() === 7 && now.getMinutes() === 0 && lastDigestDay !== day) {
        lastDigestDay = day;
        const sock = globalThis.__activeSock;
        const cfg = loadBotConfig();
        const rawOwner = cfg?.ownerNumbers?.[0] || String(sock?.user?.id || "").split("@")[0].split(":")[0];
        const num = String(rawOwner || "").replace(/[^0-9]/g, "");
        if (!num || !sock?.sendMessage) return;

        const m = getMetricsSnapshot();
        await sock.sendMessage(`${num}@s.whatsapp.net`, {
          text: `☀️ *DAILY DIGEST ARABSSBOT (${day})*\n• Uptime: ${m.upMin} menit\n• Total CMD: ${m.totalCommands} | Error: ${m.totalErrors}\n• RSS RAM: ${m.rssMb} MB\n• Top CMD: ${m.top}`
        }).catch(() => {});
      }
    } catch {}
  }, 60 * 1000);
  timer.unref?.();
  return timer;
}
