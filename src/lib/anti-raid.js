const groupBursts = new Map();

export async function checkGroupAntiRaid(sock, jid, botIsAdmin) {
  if (!botIsAdmin) return false;
  const now = Date.now();
  const rec = groupBursts.get(jid) || { count: 0, start: now, lockedUntil: 0 };

  if (rec.lockedUntil > now) return true;

  if (now - rec.start > 5000) {
    rec.count = 1;
    rec.start = now;
  } else {
    rec.count++;
  }
  groupBursts.set(jid, rec);
  if (groupBursts.size > 500) groupBursts.clear();

  if (rec.count >= 18) {
    rec.count = 0;
    rec.lockedUntil = now + 60000;
    try {
      await sock.groupSettingUpdate(jid, "announcement");
      await sock.sendMessage(jid, {
        text: "🛡️ *SMART ANTI-RAID AKTIF!*\nTerdeteksi lonjakan spam massal. Grup dikunci sementara selama *60 detik* lalu akan dibuka otomatis."
      });
      setTimeout(() => {
        sock.groupSettingUpdate(jid, "not_announcement").catch(() => {});
      }, 60000).unref?.();
      return true;
    } catch {}
  }
  return false;
}
