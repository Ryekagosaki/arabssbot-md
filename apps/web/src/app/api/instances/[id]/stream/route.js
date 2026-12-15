import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../../lib/auth.js';
import { prisma } from '../../../../../lib/prisma.js';

export const dynamic = 'force-dynamic';

export async function GET(_req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 });
  }

  const instance = await prisma.botInstance.findUnique({ where: { id: params.id } });
  if (!instance || (instance.userId !== session.user.id && session.user.role !== 'ADMIN')) {
    return new Response('Forbidden', { status: 403 });
  }

  const orchUrl = process.env.ORCHESTRATOR_URL || 'http://127.0.0.1:4001';
  const upstream = await fetch(`${orchUrl}/instances/${instance.id}/stream`, {
    headers: { 'x-orchestrator-secret': process.env.ORCHESTRATOR_SECRET || 'dev-secret-change-me' },
    cache: 'no-store'
  });

  return new Response(upstream.body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    }
  });
}
