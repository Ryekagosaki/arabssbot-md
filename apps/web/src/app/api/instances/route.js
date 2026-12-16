import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth.js';
import { prisma } from '../../../lib/prisma.js';
import { orchFetch, getSlotsStatus } from '../../../lib/orchestrator.js';
import { encryptJson } from '../../../../../../packages/shared/crypto.js';
import {
  OWNER_WORKER_ID,
  normalizePhone,
  validatePhone,
  normalizeGroupJid,
  validateGroupJid,
  resolveOwnerPhone,
  workerTenantId
} from '../../../lib/provisioning.js';

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const mode = body.mode === 'SEWA_BOT' ? 'SEWA_BOT' : 'JADIBOT';
    const botName = String(body.botName || 'ArabsBot MD').trim().slice(0, 40);
    const prefix = String(body.prefix || '.').trim().slice(0, 3) || '.';
    const apiKeys = body.apiKeys && typeof body.apiKeys === 'object' && !Array.isArray(body.apiKeys)
      ? body.apiKeys
      : {};

    const activeSub = await prisma.subscription.findFirst({
      where: {
        userId: session.user.id,
        status: 'ACTIVE',
        expiredAt: { gt: new Date() },
        plan: { type: mode }
      }
    });
    if (!activeSub) {
      return NextResponse.json(
        { error: mode === 'SEWA_BOT'
          ? 'Tidak ada paket Sewa Bot aktif. Silakan checkout terlebih dahulu.'
          : 'Tidak ada paket Jadibot aktif. Silakan checkout paket terlebih dahulu.' },
        { status: 403 }
      );
    }

    const slots = await getSlotsStatus();
    if (slots.offline) {
      return NextResponse.json({ error: "Orchestrator sedang offline. Coba beberapa saat lagi." }, { status: 503 });
    }

    if (mode === 'SEWA_BOT') {
      const groupJid = normalizeGroupJid(body.groupJid);
      const invalidGroup = validateGroupJid(groupJid);
      if (invalidGroup) return NextResponse.json({ error: invalidGroup }, { status: 400 });

      const existingRental = await prisma.groupRental.findUnique({
        where: { workerId_groupJid: { workerId: OWNER_WORKER_ID, groupJid } },
        include: { subscription: { select: { userId: true, status: true, expiredAt: true } } }
      });
      const now = new Date();
      if (
        existingRental &&
        existingRental.subscription.userId !== session.user.id &&
        existingRental.expiredAt > now &&
        existingRental.subscription.status === 'ACTIVE'
      ) {
        return NextResponse.json(
          { error: 'Group JID sedang aktif disewa oleh pengguna lain.' },
          { status: 409 }
        );
      }

      // Owner number comes from the server environment, never from the client.
      const ownerPhone = resolveOwnerPhone();
      if (!ownerPhone) {
        return NextResponse.json(
          { error: 'Nomor owner belum dikonfigurasi (PAIRING_NUMBER / OWNER_NUMBER).' },
          { status: 503 }
        );
      }

      const running = slots.instances?.some((i) => i.tenantId === OWNER_WORKER_ID);
      if (!running) {
        if (slots.active >= slots.max) {
          return NextResponse.json(
            { error: `Slot VPS penuh (${slots.active}/${slots.max}). Coba beberapa saat lagi.` },
            { status: 429 }
          );
        }
        // Shared worker has no per-rental expiry: rental expiry is tracked per GroupRental.
        const res = await orchFetch('/instances/start', {
          method: 'POST',
          body: JSON.stringify({
            tenantId: OWNER_WORKER_ID,
            instanceId: OWNER_WORKER_ID,
            phoneNumber: ownerPhone,
            expiredAtMs: 0,
            botName,
            prefix
          })
        });
        if (!res.ok) {
          const detail = await res.text().catch(() => '');
          return NextResponse.json(
            { error: detail || 'Gagal menjalankan worker nomor owner.' },
            { status: 502 }
          );
        }
      }

      await prisma.groupRental.upsert({
        where: { workerId_groupJid: { workerId: OWNER_WORKER_ID, groupJid } },
        update: { subscriptionId: activeSub.id, expiredAt: activeSub.expiredAt },
        create: {
          subscriptionId: activeSub.id,
          workerId: OWNER_WORKER_ID,
          groupJid,
          expiredAt: activeSub.expiredAt
        }
      });

      return NextResponse.json({
        ok: true,
        mode: 'SEWA_BOT',
        workerId: OWNER_WORKER_ID,
        groupJid,
        expiredAt: activeSub.expiredAt,
        note: 'Bot memakai nomor owner. Tidak perlu pairing code.'
      }, { status: 201 });
    }

    const phone = normalizePhone(body.phone);
    const invalidPhone = validatePhone(phone);
    if (invalidPhone) return NextResponse.json({ error: invalidPhone }, { status: 400 });

    if (slots.active >= slots.max) {
      return NextResponse.json(
        { error: `Slot VPS penuh (${slots.active}/${slots.max}). Coba beberapa saat lagi.` },
        { status: 429 }
      );
    }

    const instanceId = randomUUID();
    const configPayload = { botName, prefix, ...apiKeys };

    // Upsert agar user yang sudah memiliki BotInstance (mis. hasil trial JADIBOT
    // yang dibikin STOPPED) dapat memulai ulang tanpa tabrakan constraint
    // subscriptionId yang bersifat @unique.
    const instance = await prisma.botInstance.upsert({
      where: { subscriptionId: activeSub.id },
      create: {
        id: instanceId,
        subscriptionId: activeSub.id,
        phoneNumber: phone,
        authDir: `data/tenants/${instanceId}/auth`,
        configEnc: encryptJson(configPayload),
        status: 'PAIRING'
      },
      update: {
        phoneNumber: phone,
        configEnc: encryptJson(configPayload),
        status: 'PAIRING'
      }
    });

    const orchRes = await orchFetch('/instances/start', {
      method: 'POST',
      body: JSON.stringify({
        tenantId: workerTenantId('JADIBOT', instance.id),
        instanceId: instance.id,
        phoneNumber: phone,
        expiredAtMs: activeSub.expiredAt.getTime(),
        botName,
        prefix,
        apiKeys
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

    return NextResponse.json({
      ok: true,
      mode: 'JADIBOT',
      instance,
      note: 'Masukkan 8-digit pairing code yang muncul di dashboard.'
    }, { status: 201 });
  } catch (err) {
    console.error("[api/instances] error:", err);
    return NextResponse.json({ error: "Gagal memproses instance bot" }, { status: 500 });
  }
}
