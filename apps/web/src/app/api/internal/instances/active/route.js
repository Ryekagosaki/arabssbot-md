import { NextResponse } from 'next/server';
import { prisma } from '../../../../../lib/prisma.js';
import { resolveOwnerPhone } from '../../../../../lib/provisioning.js';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const secret = req.headers.get('x-internal-secret');
  if (!secret || secret !== process.env.ORCHESTRATOR_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();

  try {
    // === JADIBOT: instance yang sedang CONNECTED atau PAIRING dengan subscription ACTIVE & belum expired ===
    const jadibotInstances = await prisma.botInstance.findMany({
      where: {
        status: { in: ['CONNECTED', 'PAIRING'] },
        subscription: {
          status: 'ACTIVE',
          expiredAt: { gt: now },
        },
      },
      select: {
        id: true,
        phoneNumber: true,
        subscription: {
          select: {
            expiredAt: true,
          },
        },
      },
    });

    const jadibot = jadibotInstances.map((i) => ({
      id: i.id,
      phoneNumber: i.phoneNumber,
      expiredAt: i.subscription?.expiredAt || null,
    }));

    // === SEWA_BOT: apakah ada GroupRental aktif (expiredAt > now + subscription ACTIVE) ===
    const activeRental = await prisma.groupRental.findFirst({
      where: {
        expiredAt: { gt: now },
        subscription: {
          status: 'ACTIVE',
        },
      },
      select: { id: true },
    });

    const hasActiveSewaBot = Boolean(activeRental);

    const ownerPhone = hasActiveSewaBot ? resolveOwnerPhone() : null;

    return NextResponse.json({
      jadibot,
      hasActiveSewaBot,
      ownerPhone,
    }, { status: 200 });
  } catch (err) {
    console.error("[internal/instances/active] error:", err);
    return NextResponse.json({ error: "Gagal mengambil daftar instance aktif" }, { status: 500 });
  }
}
