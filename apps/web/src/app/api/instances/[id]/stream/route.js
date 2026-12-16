import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../../lib/auth.js';
import { findOwnedInstance } from '../../../../../lib/instance-access.js';

export const dynamic = 'force-dynamic';

export async function GET(_req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 });
  }

  const access = await findOwnedInstance(params.id, session.user.id, session.user.role);
  if (access.error) {
    return new Response(access.error, { status: access.status });
  }

  const orchUrl = process.env.ORCHESTRATOR_URL || "http://127.0.0.1:4000";
  const secret = process.env.INTERNAL_API_SECRET || process.env.ORCHESTRATOR_SECRET || "";
  const upstream = await fetch(`${orchUrl}/instances/${access.instance.id}/stream`, {
    headers: {
      "x-orchestrator-secret": secret,
      "x-internal-secret": secret
    },
    cache: 'no-store'
  });
  if (!upstream.ok || !upstream.body) {
    return new Response('Orchestrator stream tidak tersedia', { status: 502 });
  }

  return new Response(upstream.body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    }
  });
}
