import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/prisma.js';
import { getSlotsStatus } from '../../../lib/orchestrator.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  let dbOk = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch {
    dbOk = false;
  }

  const slots = await getSlotsStatus();
  const ok = dbOk && !slots.offline;

  return NextResponse.json(
    {
      status: ok ? 'ok' : 'degraded',
      db: dbOk ? 'up' : 'down',
      orchestrator: slots.offline ? 'down' : 'up',
      slots: { active: slots.active ?? 0, max: slots.max ?? 20 },
      timestamp: new Date().toISOString()
    },
    { status: ok ? 200 : 503 }
  );
}
