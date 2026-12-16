import { NextResponse } from 'next/server';
import { prisma } from '../../../../../lib/prisma.js';
import { orchFetch } from '../../../../../lib/orchestrator.js';

export const dynamic = 'force-dynamic';

// Dedup pengingat perpanjangan (mimik Redis key notified:sub:<id>:<h1|h3> dengan TTL 4 hari).
// Tidak ada layanan Redis di stack ini, jadi pakai in-memory Map dengan TTL.
// Key: "sub:<subscriptionId>:h1" | "sub:<subscriptionId>:h3" | "rental:<groupRentalId>:h1" | ...
const __notified = new Map();
const NOTIFIED_TTL_MS = 4 * 24 * 60 * 60 * 1000; // 4 hari

function __isNotified(key) {
  const expiry = __notified.get(key);
  return Boolean(expiry && expiry > Date.now());
}
function __markNotified(key) {
  __notified.set(key, Date.now() + NOTIFIED_TTL_MS);
}

// Bersihkan entri yang sudah lewat TTL agar objek tidak tumbuh tanpa batas.
setInterval(() => {
  const now = Date.now();
  for (const [key, expiry] of __notified.entries()) {
    if (expiry <= now) __notified.delete(key);
  }
}, 60 * 60 * 1000).unref();

function toJid(target) {
  const s = String(target ?? '').trim();
  if (!s) return null;
  if (s.includes('@')) return s; // sudah jid (group @g.us atau user @s.whatsapp.net)
  const digits = s.replace(/[^0-9]/g, '');
  return digits ? `${digits}@s.whatsapp.net` : null;
}

export async function POST(req) {
  const secret = req.headers.get('x-internal-secret');
  if (!secret || secret !== process.env.ORCHESTRATOR_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  const h1 = new Date(now.getTime() + 24 * 60 * 60 * 1000); // <= 24 jam
  const h3 = new Date(now.getTime() + 72 * 60 * 60 * 1000); // <= 72 jam

  try {
    // === 1. Tandai subscription yang sudah expired -> EXPIRED, hentikan BotInstance ===
    const expiredSubs = await prisma.subscription.findMany({
      where: {
        status: 'ACTIVE',
        expiredAt: { lte: now },
      },
      select: {
        id: true,
        botInstance: { select: { id: true } },
        groupRentals: { select: { id: true } },
      },
    });

    const expiredIds = expiredSubs.map((s) => s.id);
    let stoppedInstances = 0;

    if (expiredIds.length) {
      await prisma.subscription.updateMany({
        where: { id: { in: expiredIds } },
        data: { status: 'EXPIRED' },
      });

      for (const sub of expiredSubs) {
        if (sub.botInstance) {
          await prisma.botInstance.update({
            where: { id: sub.botInstance.id },
            data: { status: 'STOPPED' },
          });
          stoppedInstances++;
          // Beritahu orchestrator untuk mematikan worker jika sedang aktif.
          try {
            await orchFetch(`/instances/${sub.botInstance.id}/stop`, { method: 'POST' });
          } catch { /* best effort */ }
        }
      }
    }

    // === 2. Deteksi subscription yang akan expired (<= 72 jam), kirim pengingat sekali ===
    const upcomingSubs = await prisma.subscription.findMany({
      where: {
        status: 'ACTIVE',
        expiredAt: { gt: now, lte: h3 },
      },
      include: {
        user: { select: { id: true, email: true, phone: true } },
        plan: { select: { name: true } },
      },
    });

    // === 3. Deteksi GroupRental yang akan expired (<= 72 jam) ===
    const upcomingRentals = await prisma.groupRental.findMany({
      where: {
        expiredAt: { gt: now, lte: h3 },
        subscription: { status: 'ACTIVE' },
      },
      include: {
        subscription: { include: { plan: { select: { name: true } } } },
      },
    });

    let remindersSent = 0;

    async function kirim(target, text) {
      const jid = toJid(target);
      if (!jid) return false;
      try {
        const res = await orchFetch('/notify', {
          method: 'POST',
          body: JSON.stringify({ to: jid, text }),
        });
        if (!res.ok) return false;
        const data = await res.json().catch(() => ({}));
        return Boolean(data.ok);
      } catch {
        return false;
      }
    }

    for (const sub of upcomingSubs) {
      const sisaMs = sub.expiredAt.getTime() - now.getTime();
      const bucket = sisaMs <= 24 * 60 * 60 * 1000 ? 'h1' : 'h3';
      const key = `sub:${sub.id}:${bucket}`;
      if (__isNotified(key)) continue;

      const to = sub.user?.phone;
      if (!to) continue;
      const hari = Math.ceil(sisaMs / (24 * 60 * 60 * 1000)) || 1;
      const text = `🔔 *Pengingat Perpanjangan*
Paket *${sub.plan?.name || "-" }* akan expired dalam ${hari} hari (${new Date(sub.expiredAt).toLocaleDateString("id-ID")}).
Perpanjang segera agar bot tidak terhentikan.

ArabssBot`;
      if (await kirim(to, text)) { __markNotified(key); remindersSent++; }
    }

    for (const rental of upcomingRentals) {
      const sisaMs = rental.expiredAt.getTime() - now.getTime();
      const bucket = sisaMs <= 24 * 60 * 60 * 1000 ? 'h1' : 'h3';
      const key = `rental:${rental.id}:${bucket}`;
      if (__isNotified(key)) continue;

      const hari = Math.ceil(sisaMs / (24 * 60 * 60 * 1000)) || 1;
      const text = `🔔 *Pengingat Perpanjangan Sewa Grup*
Grup *${rental.groupJid}* (paket ${rental.subscription?.plan?.name || "-"}) akan expired dalam ${hari} hari (${new Date(rental.expiredAt).toLocaleDateString("id-ID")}).
Perpanjang segera agar worker grup tidak terhentikan.

ArabssBot`;
      if (await kirim(rental.groupJid, text)) { __markNotified(key); remindersSent++; }
    }

    return NextResponse.json({
      ok: true,
      expiredCount: expiredSubs.length,
      stoppedInstances,
      remindersSent,
    }, { status: 200 });
  } catch (err) {
    console.error("[cron/expire] error:", err);
    return NextResponse.json({ ok: false, error: "Gagal menjalankan cron expire" }, { status: 500 });
  }
}
