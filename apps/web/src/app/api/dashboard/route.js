import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth.js';
import { prisma } from '../../../lib/prisma.js';
import { getSlotsStatus } from '../../../lib/orchestrator.js';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  const todayKey = now.toISOString().slice(0, 10);

  const [user, subscriptions, instances, rentals, plans, usage, slots] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, email: true, name: true, role: true, hasUsedTrial: true }
    }),
    prisma.subscription.findMany({
      where: { userId: session.user.id },
      include: { plan: true },
      orderBy: { expiresAt: 'desc' }
    }),
    prisma.botInstance.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: 'desc' }
    }),
    prisma.groupRental.findMany({
      where: { userId: session.user.id },
      orderBy: { expiresAt: 'desc' }
    }),
    prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { priceIdr: 'asc' }
    }),
    prisma.usageCounter.findFirst({
      where: { userId: session.user.id, dateKey: todayKey }
    }),
    getSlotsStatus()
  ]);

  return NextResponse.json({
    user,
    subscriptions,
    instances,
    rentals,
    plans,
    usageToday: usage?.commandCount || 0,
    slots
  });
}
