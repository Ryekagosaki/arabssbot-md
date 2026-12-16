import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../lib/auth.js';
import { prisma } from '../../../../lib/prisma.js';
import { getSlotsStatus, orchFetch } from '../../../../lib/orchestrator.js';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== 'SUPERADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const [usersCount, activeSubs, instances, transactions, slots, users, plans, rentals, revenue] = await Promise.all([
    prisma.user.count(),
    prisma.subscription.count({ where: { status: 'ACTIVE', expiredAt: { gt: new Date() } } }),
    prisma.botInstance.findMany({
      include: {
        subscription: {
          include: {
            user: { select: { email: true, name: true } },
            plan: { select: { name: true } }
          }
        }
      },
      orderBy: { lastActiveAt: 'desc' },
      take: 50
    }),
    prisma.transaction.findMany({
      include: { user: { select: { email: true } }, plan: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30
    }),
    getSlotsStatus(),
    prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        _count: { select: { subscriptions: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: 50
    }),
    prisma.plan.findMany({ orderBy: [{ type: 'asc' }, { priceIdr: 'asc' }] }),
    prisma.groupRental.findMany({
      include: {
        subscription: {
          include: { user: { select: { email: true } }, plan: { select: { name: true } } }
        }
      },
      orderBy: { expiredAt: 'desc' },
      take: 50
    }),
    prisma.transaction.aggregate({ where: { status: 'PAID' }, _sum: { amountIdr: true } })
  ]);

  return NextResponse.json({
    usersCount,
    activeSubs,
    instances,
    transactions,
    slots,
    users,
    plans,
    rentals,
    revenuePaid: revenue._sum.amountIdr || 0
  });
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== 'SUPERADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  let body;
  try {
    body = await req.json();
  } catch (_err) {
    return NextResponse.json({ error: 'Body tidak valid' }, { status: 400 });
  }

  const { action, instanceId } = body;
  if (action !== 'FORCE_STOP' || !instanceId) {
    return NextResponse.json({ error: 'Aksi tidak dikenal' }, { status: 400 });
  }

  const instance = await prisma.botInstance.findUnique({ where: { id: instanceId } });
  if (!instance) {
    return NextResponse.json({ error: 'Instance tidak ditemukan' }, { status: 404 });
  }

  try {
    const res = await orchFetch(`/instances/${instanceId}/stop`, { method: 'POST' });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      return NextResponse.json(
        { error: detail || 'Gagal menghentikan instance di orchestrator.' },
        { status: 502 }
      );
    }
    await prisma.botInstance.update({ where: { id: instanceId }, data: { status: 'STOPPED' } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err?.message || 'Gagal menghentikan instance' }, { status: 500 });
  }
}
