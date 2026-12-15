import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma.js';
import { verifyTripaySignature } from '../../../../../../packages/shared/tripay.js';

export async function POST(req) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-callback-signature') || '';
    if (!verifyTripaySignature(rawBody, signature)) {
      return NextResponse.json({ success: false, message: 'Invalid signature' }, { status: 403 });
    }

    const payload = JSON.parse(rawBody);
    const tx = await prisma.transaction.findUnique({
      where: { merchantRef: payload.merchant_ref },
      include: { plan: true }
    });
    if (!tx) {
      return NextResponse.json({ success: false, message: 'Transaction not found' }, { status: 404 });
    }

    if (payload.status === 'PAID' && tx.status !== 'PAID') {
      const now = new Date();
      const durationMs = Math.min(tx.plan.durationDays, 180) * 24 * 60 * 60 * 1000;
      const expiresAt = new Date(now.getTime() + durationMs);

      await prisma.$transaction(async (db) => {
        await db.transaction.update({
          where: { id: tx.id },
          data: { status: 'PAID', paidAt: now }
        });

        await db.subscription.create({
          data: {
            userId: tx.userId,
            planId: tx.planId,
            status: 'ACTIVE',
            startsAt: now,
            expiresAt
          }
        });

        if (tx.plan.type === 'SEWA_BOT' && tx.metadata?.groupJid) {
          await db.groupRental.create({
            data: {
              userId: tx.userId,
              groupJid: tx.metadata.groupJid,
              status: 'ACTIVE',
              expiresAt
            }
          });
        }
      });
    } else if (payload.status === 'EXPIRED' || payload.status === 'FAILED') {
      await prisma.transaction.update({
        where: { id: tx.id },
        data: { status: payload.status }
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ success: false, message: err?.message }, { status: 500 });
  }
}
