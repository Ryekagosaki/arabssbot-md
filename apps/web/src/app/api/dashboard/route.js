import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth.js';
import { prisma } from '../../../lib/prisma.js';
import { getSlotsStatus } from '../../../lib/orchestrator.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();
    // Zona WIB (Asia/Jakarta), konsisten dengan UsageCounter di Fase 2.
    const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

    const [user, subscriptions, plans, slots] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: { id: true, email: true, name: true, role: true, hasUsedTrial: true }
      }),
      prisma.subscription.findMany({
        where: { userId: session.user.id },
        include: { plan: true },
        orderBy: { expiredAt: 'desc' }
      }),
      prisma.plan.findMany({
        where: { isActive: true },
        orderBy: { priceIdr: 'asc' }
      }),
      getSlotsStatus()
    ]);

    const subscriptionIds = subscriptions.map((subscription) => subscription.id);

    const [instances, rentals, usage, transactions] = await Promise.all([
      prisma.botInstance.findMany({
        where: { subscriptionId: { in: subscriptionIds } },
        include: { subscription: { include: { plan: { select: { name: true } } } } },
        orderBy: { lastActiveAt: 'desc' }
      }),
      prisma.groupRental.findMany({
        where: { subscriptionId: { in: subscriptionIds } },
        orderBy: { expiredAt: 'desc' }
      }),
      prisma.usageCounter.findMany({
        where: { dateYmd: todayKey, subscriptionId: { in: subscriptionIds } },
        include: {
          subscription: {
            select: {
              id: true,
              plan: { select: { dailyAiLimit: true, dailyDlLimit: true } }
            }
          }
        }
      }),
      prisma.transaction.findMany({
        where: { userId: session.user.id },
        include: { plan: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 10
      })
    ]);

    // Agregasi usage harian per subscription (untuk tampilkan kuota AI vs Download per paket).
    const usageBySub = new Map();
    for (const row of usage) {
      const subId = row.subscriptionId;
      let entry = usageBySub.get(subId);
      if (!entry) {
        entry = { cmdTotal: 0, aiUsed: 0, dlUsed: 0, dailyAiLimit: 0, dailyDlLimit: 0 };
        usageBySub.set(subId, entry);
      }
      entry.cmdTotal += row.cmdTotal;
      entry.aiUsed += row.aiUsed;
      entry.dlUsed += row.dlUsed;
      entry.dailyAiLimit = row.subscription?.plan?.dailyAiLimit ?? entry.dailyAiLimit;
      entry.dailyDlLimit = row.subscription?.plan?.dailyDlLimit ?? entry.dailyDlLimit;
    }

    const usageToday = {
      total: usage.reduce((acc, row) => acc + row.cmdTotal, 0),
      bySubscription: Array.from(usageBySub.entries()).map(([subId, entry]) => ({
        subscriptionId: subId,
        ...entry
      }))
    };

    return NextResponse.json({
      user,
      subscriptions,
      instances,
      rentals,
      plans,
      transactions,
      usageToday,
      slots
    });
  } catch (err) {
    console.error('[dashboard GET]', err);
    return NextResponse.json({ error: 'Gagal memuat data dashboard' }, { status: 500 });
  }
}