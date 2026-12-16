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

  const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  if (!__rateCheck(ip)) {
    return NextResponse.json({ error: 'Terlalu banyak percobaan. Coba lagi nanti.' }, { status: 429 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Body JSON tidak valid' }, { status: 400 });
  }
  const { planId, groupJid } = body;

  try {
    if (!planId) {
      return NextResponse.json({ error: 'planId wajib diisi' }, { status: 400 });
    }

    const plan = await prisma.plan.findUnique({ where: { id: planId } });
    if (!plan || !plan.isActive || plan.priceIdr !== 0) {
      return NextResponse.json({ error: 'Paket gratis tidak ditemukan atau tidak aktif.' }, { status: 404 });
    }

    // Cek trial paralel: user.hasUsedTrial dan subscription paket gratis yang aktif.
    const [userRecord, existingPaidTrial] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: { hasUsedTrial: true },
      }),
      prisma.subscription.findFirst({
        where: {
          userId: session.user.id,
          plan: { priceIdr: 0 },
        },
        select: { id: true },
      }),
    ]);
    if (userRecord?.hasUsedTrial || existingPaidTrial) {
      return NextResponse.json(
        { error: 'Anda sudah pernah mengaktifkan paket gratis/trial. 1x per user.' },
        { status: 409 }
      );
    }

    const now = new Date();
    const durationMs = Math.min(plan.durationDays, 180) * 24 * 60 * 60 * 1000;
    const expiredAt = new Date(now.getTime() + durationMs);

    let normalizedGid = null;
    // Untuk SEWA_BOT: normalisasi dan validasi groupJid SEBELUM transaksi.
    if (plan.type === 'SEWA_BOT') {
      normalizedGid = normalizeGroupJid(groupJid);
      const invalid = validateGroupJid(normalizedGid);
      if (invalid) {
        return NextResponse.json({ error: invalid }, { status: 400 });
      }
      const existingRental = await prisma.groupRental.findUnique({
        where: { workerId_groupJid: { workerId: OWNER_WORKER_ID, groupJid: normalizedGid } },
        include: { subscription: { select: { userId: true, status: true, expiredAt: true } } }
      });
      const rentalNow = new Date();
      if (
        existingRental &&
        existingRental.subscription.userId !== session.user.id &&
        existingRental.expiredAt > rentalNow &&
        existingRental.subscription.status === 'ACTIVE'
      ) {
        return NextResponse.json(
          { error: 'Group JID sedang aktif disewa oleh pengguna lain.' },
          { status: 409 }
        );
      }
    }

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
      if (claim.count === 0) {
        const err = new Error('Trial sudah digunakan');
        err.status = 409;
        throw err;
      }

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
        await db.groupRental.create({
          data: {
            subscriptionId: subscription.id,
            workerId: OWNER_WORKER_ID,
            groupJid: normalizedGid,
            expiredAt,
          },
        });
        return { subscription, rental: true, groupJid: normalizedGid };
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
    if (err?.status === 409 || err?.code === 'P2002') {
      console.error('[trial POST]', err);
      return NextResponse.json({ error: 'Trial sudah digunakan' }, { status: 409 });
    }
    console.error('[trial POST]', err);
    return NextResponse.json({ error: 'Gagal mengaktifkan paket gratis' }, { status: 500 });
  }
}
