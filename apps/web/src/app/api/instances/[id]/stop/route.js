import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../../lib/auth.js';
import { prisma } from '../../../../../lib/prisma.js';
import { findOwnedInstance } from '../../../../../lib/instance-access.js';
import { orchFetch } from '../../../../../lib/orchestrator.js';

export async function POST(_req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const access = await findOwnedInstance(params.id, session.user.id, session.user.role);
  if (access.error) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  let res;
  try {
    res = await orchFetch(`/instances/${access.instance.id}/stop`, { method: 'POST' });
  } catch {
    return NextResponse.json({ error: 'Orchestrator tidak tersedia' }, { status: 503 });
  }

  if (!res.ok && res.status !== 404) {
    const detail = await res.text().catch(() => '');
    return NextResponse.json(
      { error: detail || 'Gagal menghentikan instance di orchestrator.' },
      { status: 502 }
    );
  }

  await prisma.botInstance.update({
    where: { id: access.instance.id },
    data: { status: 'STOPPED' }
  });

  if (res.status === 404) {
    return NextResponse.json({ ok: true, alreadyStopped: true });
  }

  return NextResponse.json({ ok: true });
}
