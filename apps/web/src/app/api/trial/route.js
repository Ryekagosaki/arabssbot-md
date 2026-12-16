import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth.js';
import { prisma } from '../../../lib/prisma.js';
import { normalizeGroupJid, validateGroupJid, OWNER_WORKER_ID } from '../../../lib/provisioning.js';

export const dynamic = 'force-dynamic';

// Rate limiter sederhana dalam memori per IP (mimik Redis, tanpa dependensi tambahan).
// Key: "trial:<ip>", window 1 menit, maksimal 5 request.
const __trialRate = new Map();
const TRIAL_WINDOW_MS = 60 * 1000;
const TRIAL_MAX = 5;

function __rateCheck(ip) {
  const now = Date.now();
  const entry = __trialRate.get(ip);
  if (!entry || entry.resetAt <= now) {
    __trialRate.set(ip, { count: 1, resetAt: now + TRIAL_WINDOW_MS });
    return true;
  }
  if (entry.count >= TRIAL_MAX) return false;
  entry.count++;
  return true;
}
// Bersihkan entri kadaluarsa.
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of __trialRate.entries()) {
    if (entry.resetAt <= now) __trialRate.delete(ip);
  }
}, 60 * 1000).unref();

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const ip = req.headers.get('x-forwarded-for') || 'unknown';
  if (!__rateCheck(ip)) {
    return NextResponse.json({ error: 'Terlalu banyak percobaan. Coba lagi nanti.' }, { status: 429 });
  }

  try {
    const body = await req.json();
    const { planId, groupJid } = body;

    if (!planId) {
      return NextResponse.json({ error: 'planId wajib diisi' }, { status: 400 });
    }

    const plan = await prisma.plan.findUnique({ where: { id: planId } });
    if (!plan || !plan.isActive || plan.priceIdr !== 0) {
      return NextResponse.json({ error: 'Paket gratis tidak ditemukan atau tidak aktif.' }, { status: 404 });
    }

    // 1 user hanya boleh mengklaim paket trial (priceIdr === 0) maksimal 1 kali.
    const hasTrial = await prisma.subscription.findFirst({
      where: {
        userId: session.user.id,
        plan: { priceIdr: 0 },
      },
      select: { id: true },
    });
    if (hasTrial) {
      return NextResponse.json(
        { error: 'Anda sudah pernah mengaktifkan paket gratis/trial. 1x per user.' },
        { status: 409 }
      );
    }

    const now = new Date();
    const durationMs = Math.min(plan.durationDays, 180) * 24 * 60 * 60 * 1000;
    const expiredAt = new Date(now.getTime() + durationMs);

    const result = await prisma.$transaction(async (db) => {
      const existingTrial = await db.subscription.findFirst({
        where: { userId: session.user.id, plan: { priceIdr: 0 } },
        select: { id: true },
      });
      if (existingTrial) return { conflict: true };

      const claim = await db.user.updateMany({
        where: { id: session.user.id, hasUsedTrial: false },
        data: { hasUsedTrial: true },
      });
      if (claim.count !== 1) return { conflict: true };

      const subscription = await db.subscription.create({
        data: {
          userId: session.user.id,
          planId: plan.id,
          status: 'ACTIVE',
          isTrial: true,
          startedAt: now,
          expiredAt,
        },
      });

      if (plan.type === 'SEWA_BOT') {
        const gid = normalizeGroupJid(groupJid);
        const invalid = validateGroupJid(gid);
        if (invalid) {
          throw new Error(invalid);
        }
        await db.groupRental.create({
          data: {
            subscriptionId: subscription.id,
            workerId: OWNER_WORKER_ID,
            groupJid: gid,
            expiredAt,
          },
        });
        return { subscription, rental: true, groupJid: gid };
      }

      // JADIBOT: buat BotInstance STOPPED agar user bisa mulai pairing nanti.
      const instance = await db.botInstance.create({
        data: {
          subscriptionId: subscription.id,
          phoneNumber: null,
          authDir: `data/tenants/${subscription.id}/auth`,
          configEnc: null,
          status: 'STOPPED',
        },
      });
      return { subscription, rental: false, instanceId: instance.id };
    });

    if (result.conflict) {
      return NextResponse.json(
        { error: 'Anda sudah pernah mengaktifkan paket gratis/trial. 1x per user.' },
        { status: 409 }
      );
    }

    return NextResponse.json({
      ok: true,
      mode: plan.type,
      subscriptionId: result.subscription.id,
      expiredAt: result.subscription.expiredAt,
      ...(result.rental ? { groupJid: result.groupJid, workerId: OWNER_WORKER_ID } : { instanceId: result.instanceId }),
    }, { status: 201 });
  } catch (err) {
    // prisma.$transaction akan melempar error validasi GroupRental; tangkap dengan pesan ramah.
    return NextResponse.json({ error: err?.message || 'Gagal mengaktifkan paket gratis' }, { status: 500 });
  }
}
