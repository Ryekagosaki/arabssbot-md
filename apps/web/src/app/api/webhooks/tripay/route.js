import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma.js';
import { verifyTripaySignature } from '../../../../../../../packages/shared/tripay.js';
import { OWNER_WORKER_ID, normalizeGroupJid } from '../../../../lib/provisioning.js';

function decodeGatewayRef(raw) {
  if (!raw || !raw.startsWith('{')) return { reference: raw, groupJid: null };
  try {
    const decoded = JSON.parse(raw);
    return {
      reference: decoded?.reference || null,
      groupJid: typeof decoded?.groupJid === 'string' ? normalizeGroupJid(decoded.groupJid) : null
    };
  } catch (_err) {
    return { reference: raw, groupJid: null };
  }
}

export async function POST(req) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-callback-signature') || '';
    if (!verifyTripaySignature(rawBody, signature)) {
      return NextResponse.json({ success: false, message: 'Invalid signature' }, { status: 403 });
    }

    const payload = JSON.parse(rawBody);
    if (!payload?.merchant_ref) {
      return NextResponse.json({ success: false, message: "merchant_ref wajib ada" }, { status: 400 });
    }
    const tx = await prisma.transaction.findUnique({
      where: { orderId: payload.merchant_ref },
      include: { plan: true }
    });
    if (!tx) {
      return NextResponse.json({ success: false, message: 'Transaction not found' }, { status: 404 });
    }

    if (payload.status === 'PAID' && tx.status !== 'PAID') {
      if (payload.total_amount !== undefined && Number(payload.total_amount) < tx.amountIdr) {
        return NextResponse.json({ success: false, message: 'Amount mismatch' }, { status: 400 });
      }
      const now = new Date();
      const durationMs = Math.min(tx.plan.durationDays, 180) * 24 * 60 * 60 * 1000;
      const expiredAt = new Date(now.getTime() + durationMs);
      const { reference, groupJid } = decodeGatewayRef(tx.gatewayRef);

      // Idempotent: hanya transaksi PENDING yang diproses. Duplikat callback
      // (tx sudah PAID) akan dilewati di atas, dan race condition antara dua
      // request paralel dicegah oleh kondisi status di bawah.
      const updatedTx = await prisma.$transaction(async (db) => {
        const txUpdated = await db.transaction.updateMany({
          where: { id: tx.id, status: 'PENDING' },
          data: { status: 'PAID', paidAt: now }
        });
        if (txUpdated.count === 0) {
          return null; // sudah diproses request lain / sudah PAID
        }

        // Cek subscription ACTIVE existing untuk user + plan yang sama.
        // Jika ada, perpanjang expiredAt. Jika tidak, buat baru.
        const existingSub = await db.subscription.findFirst({
          where: {
            userId: tx.userId,
            planId: tx.planId,
            status: 'ACTIVE',
            expiredAt: { gt: now }
          }
        });

        let subscription;
        const effectiveExpiredAt = existingSub && existingSub.expiredAt > now
          ? new Date(existingSub.expiredAt.getTime() + durationMs)
          : expiredAt;
        if (existingSub) {
          subscription = await db.subscription.update({
            where: { id: existingSub.id },
            data: { expiredAt: effectiveExpiredAt }
          });
        } else {
          subscription = await db.subscription.create({
            data: {
              userId: tx.userId,
              planId: tx.planId,
              status: 'ACTIVE',
              startedAt: now,
              expiredAt
            }
          });
        }

        if (tx.plan.type === "SEWA_BOT" && groupJid?.endsWith("@g.us")) {
          const existingRental = await db.groupRental.findUnique({
            where: { workerId_groupJid: { workerId: OWNER_WORKER_ID, groupJid } },
            include: { subscription: { select: { userId: true, status: true, expiredAt: true } } }
          });
          if (
            existingRental &&
            existingRental.subscription.userId !== tx.userId &&
            existingRental.expiredAt > now &&
            existingRental.subscription.status === 'ACTIVE'
          ) {
            console.warn('[webhook/tripay] Group JID sedang aktif disewa oleh pengguna lain, lewati upsert rental.');
          } else {
            await db.groupRental.upsert({
              where: { workerId_groupJid: { workerId: OWNER_WORKER_ID, groupJid } },
              update: { subscriptionId: subscription.id, expiredAt: effectiveExpiredAt },
              create: { subscriptionId: subscription.id, workerId: OWNER_WORKER_ID, groupJid, expiredAt: effectiveExpiredAt }
            });
          }
        }

        return { tx, subscription };
      });

      if (!updatedTx) {
        // Duplikat / sudah diproses — tidak ada yang perlu dilakukan.
        return NextResponse.json({ success: true, message: 'Already processed' });
      }
    } else if ((payload.status === "EXPIRED" || payload.status === "FAILED") && tx.status === "PENDING") {
      await prisma.transaction.updateMany({
        where: { id: tx.id, status: "PENDING" },
        data: { status: payload.status }
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[webhook/tripay] error:", err);
    return NextResponse.json({ success: false, message: "Internal webhook error" }, { status: 500 });
  }
}
