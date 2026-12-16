import { NextResponse } from 'next/server';
import { prisma } from '../../../../../../lib/prisma.js';

export const dynamic = 'force-dynamic';

export async function POST(req, { params }) {
  const secret = req.headers.get('x-internal-secret');
  if (!secret || secret !== process.env.ORCHESTRATOR_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const id = params.id;
  const body = await req.json().catch(() => ({}));
  const { status, pairingCode } = body;

  const ALLOWED_STATUS = new Set(["PAIRING", "CONNECTED", "STOPPED", "ERROR", "EXPIRED"]);
  if (!status || !ALLOWED_STATUS.has(status)) {
    return NextResponse.json({ error: "status tidak valid" }, { status: 400 });
  }

  try {
    const instance = await prisma.botInstance.findUnique({ where: { id } });
    if (!instance) {
      return NextResponse.json({ error: 'Instance tidak ditemukan' }, { status: 404 });
    }

    const updated = await prisma.botInstance.update({
      where: { id },
      data: {
        status,
        ...(pairingCode !== undefined ? { pairingCode } : {}),
        lastActiveAt: new Date(),
      },
    });

    return NextResponse.json({ ok: true, instance: { id: updated.id, status: updated.status, pairingCode: updated.pairingCode } });
  } catch (err) {
    console.error("[internal/instances/status] error:", err);
    return NextResponse.json({ error: "Gagal sinkronkan status instance" }, { status: 500 });
  }
}
