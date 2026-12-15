import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../lib/auth.js';
import { prisma } from '../../../../lib/prisma.js';
import { getSlotsStatus, orchFetch } from '../../../../lib/orchestrator.js';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const [usersCount, activeSubs, instances, transactions, slots] = await Promise.all([
    prisma.user.count(),
    prisma.subscription.count({ where: { status: 'ACTIVE', expiresAt: { gt: new Date() } } }),
    prisma.botInstance.findMany({
      include: { user: { select: { email: true, name: true } } },
      orderBy: { updatedAt: 'desc' },
      take: 50
    }),
    prisma.transaction.findMany({
      include: { user: { select: { email: true } }, plan: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30
    }),
    getSlotsStatus()
  ]);

  return NextResponse.json({ usersCount, activeSubs, instances, transactions, slots });
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const { action, instanceId } = await req.json();
  if (action === 'FORCE_STOP' && instanceId) {
    await orchFetch(`/instances/${instanceId}/stop`, { method: 'POST' });
    await prisma.botInstance.update({ where: { id: instanceId }, data: { status: 'STOPPED' } });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: 'Aksi tidak dikenal' }, { status: 400 });
}
