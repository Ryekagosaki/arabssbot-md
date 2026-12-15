import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../../lib/auth.js';
import { prisma } from '../../../../../lib/prisma.js';
import { orchFetch } from '../../../../../lib/orchestrator.js';

export async function POST(_req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const instance = await prisma.botInstance.findUnique({ where: { id: params.id } });
  if (!instance) {
    return NextResponse.json({ error: 'Instance tidak ditemukan' }, { status: 404 });
  }
  if (instance.userId !== session.user.id && session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const res = await orchFetch(`/instances/${instance.id}/stop`, { method: 'POST' });
  await prisma.botInstance.update({
    where: { id: instance.id },
    data: { status: 'STOPPED' }
  });

  return NextResponse.json({ ok: res.ok });
}
