import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth.js';
import { prisma } from '../../../lib/prisma.js';
import { orchFetch, getSlotsStatus } from '../../../lib/orchestrator.js';
import { encryptJson } from '../../../../../packages/shared/crypto.js';

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const phone = String(body.phone || '').replace(/[^0-9]/g, '');
    const botName = String(body.botName || 'ArabsBot MD').trim().slice(0, 40);
    const prefix = String(body.prefix || '.').trim().slice(0, 3) || '.';
    const apiKeys = body.apiKeys && typeof body.apiKeys === 'object' ? body.apiKeys : {};

    if (phone.length < 9 || phone.length > 16) {
      return NextResponse.json(
        { error: 'Nomor WhatsApp tidak valid (contoh: 6281234567890).' },
        { status: 400 }
      );
    }

    const activeSub = await prisma.subscription.findFirst({
      where: {
        userId: session.user.id,
        status: 'ACTIVE',
        expiresAt: { gt: new Date() },
        plan: { type: 'JADIBOT' }
      },
      include: { plan: true }
    });

    if (!activeSub) {
      return NextResponse.json(
        { error: 'Tidak ada paket Jadibot aktif. Silakan checkout paket terlebih dahulu.' },
        { status: 403 }
      );
    }

    const slots = await getSlotsStatus();
    if (slots.active >= slots.max) {
      return NextResponse.json(
        { error: `Slot VPS penuh (${slots.active}/${slots.max}). Coba beberapa saat lagi.` },
        { status: 429 }
      );
    }

    const encryptedKeys = Object.keys(apiKeys).length ? encryptJson(apiKeys) : null;

    const instance = await prisma.botInstance.create({
      data: {
        userId: session.user.id,
        subscriptionId: activeSub.id,
        phoneNumber: phone,
        botName,
        prefix,
        encryptedApiKeys: encryptedKeys,
        status: 'PAIRING'
      }
    });

    const orchRes = await orchFetch('/instances/start', {
      method: 'POST',
      body: JSON.stringify({
        instanceId: instance.id,
        userId: session.user.id,
        phone,
        botName,
        prefix
      })
    });

    const orchData = await orchRes.json().catch(() => ({}));
    if (!orchRes.ok) {
      await prisma.botInstance.update({
        where: { id: instance.id },
        data: { status: 'ERROR' }
      });
      return NextResponse.json(
        { error: orchData.error || 'Gagal menjalankan worker di orchestrator.' },
        { status: orchRes.status }
      );
    }

    return NextResponse.json({ ok: true, instance, orchestrator: orchData }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err?.message || 'Gagal membuat instance' }, { status: 500 });
  }
}
