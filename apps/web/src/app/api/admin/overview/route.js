import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../lib/auth.js';
import { prisma } from '../../../../lib/prisma.js';
import { getSlotsStatus, orchFetch } from '../../../../lib/orchestrator.js';

function startOfTodayWIB(date = new Date()) {
  const wibTime = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
  const [hh, mm, ss] = wibTime.split(':').map(Number);
  return new Date(date.getTime() - (hh * 3600 + mm * 60 + ss) * 1000);
}

function todayYmdWIB() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== 'SUPERADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const todayStart = startOfTodayWIB();
  const todayYmd = todayYmdWIB();
  const now = new Date();

  const [
    usersCount,
    activeSubs,
    subsSewaBot,
    subsJadibot,
    instances,
    transactions,
    slots,
    users,
    plans,
    rentals,
    revenue,
    revenueToday,
    usageToday,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.subscription.count({ where: { status: 'ACTIVE', expiredAt: { gt: now } } }),
    prisma.subscription.count({
      where: { status: 'ACTIVE', expiredAt: { gt: now }, plan: { type: 'SEWA_BOT' } },
    }),
    prisma.subscription.count({
      where: { status: 'ACTIVE', expiredAt: { gt: now }, plan: { type: 'JADIBOT' } },
    }),
    prisma.botInstance.findMany({
      include: {
        subscription: {
          include: {
            user: { select: { email: true, name: true } },
            plan: { select: { name: true } },
          },
        },
      },
      orderBy: { lastActiveAt: 'desc' },
      take: 50,
    }),
    prisma.transaction.findMany({
      include: { user: { select: { email: true } }, plan: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
    getSlotsStatus(),
    prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        _count: { select: { subscriptions: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.plan.findMany({ orderBy: [{ type: 'asc' }, { priceIdr: 'asc' }] }),
    prisma.groupRental.findMany({
      include: {
        subscription: {
          include: { user: { select: { email: true } }, plan: { select: { name: true } } },
        },
      },
      orderBy: { expiredAt: 'desc' },
      take: 50,
    }),
    prisma.transaction.aggregate({ where: { status: 'PAID' }, _sum: { amountIdr: true } }),
    prisma.transaction.aggregate({
      where: { status: 'PAID', paidAt: { gte: todayStart } },
      _sum: { amountIdr: true },
    }),
    prisma.usageCounter.aggregate({
      where: { dateYmd: todayYmd },
      _sum: { cmdTotal: true, aiUsed: true, dlUsed: true },
    }),
  ]);

  return NextResponse.json({
    usersCount,
    activeSubs,
    subsSewaBot,
    subsJadibot,
    instances,
    transactions,
    slots,
    users,
    plans,
    rentals,
    revenuePaid: revenue._sum.amountIdr || 0,
    revenueToday: revenueToday._sum.amountIdr || 0,
    usageToday: {
      cmdTotal: usageToday._sum.cmdTotal || 0,
      aiUsed: usageToday._sum.aiUsed || 0,
      dlUsed: usageToday._sum.dlUsed || 0,
    },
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
  const now = new Date();

  const { action, instanceId } = body;
  if (action !== 'FORCE_STOP' && action !== 'EXTEND_SUB') {
    return NextResponse.json({ error: 'Aksi tidak dikenal' }, { status: 400 });
  }

  if (action === 'FORCE_STOP') {
    if (!instanceId) {
      return NextResponse.json({ error: 'instanceId wajib diisi' }, { status: 400 });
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
      console.error('[admin/overview FORCE_STOP]', err);
      return NextResponse.json({ error: 'Gagal menghentikan instance' }, { status: 500 });
    }
  }

  if (action === 'EXTEND_SUB') {
    const { subscriptionId, days } = body;
    if (!subscriptionId || !days) {
      return NextResponse.json({ error: 'subscriptionId dan days wajib diisi' }, { status: 400 });
    }
    const d = Number(days);
    if (![7, 30].includes(d)) {
      return NextResponse.json({ error: 'days harus 7 atau 30' }, { status: 400 });
    }
    const sub = await prisma.subscription.findUnique({ where: { id: subscriptionId } });
    if (!sub) {
      return NextResponse.json({ error: 'Subscription tidak ditemukan' }, { status: 404 });
    }
    try {
      const base = sub.expiredAt && sub.expiredAt > now ? sub.expiredAt : now;
      const expiredAt = new Date(base.getTime() + d * 24 * 60 * 60 * 1000);
      await prisma.subscription.update({
        where: { id: subscriptionId },
        data: { status: 'ACTIVE', expiredAt },
      });
      return NextResponse.json({ ok: true, subscriptionId, expiredAt });
    } catch (err) {
      console.error('[admin/overview EXTEND_SUB]', err);
      return NextResponse.json({ error: 'Gagal memperpanjang subscription' }, { status: 500 });
    }
  }

  return NextResponse.json({ error: 'Aksi tidak dikenal' }, { status: 400 });
}
