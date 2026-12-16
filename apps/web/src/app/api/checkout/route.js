import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth.js';
import { prisma } from '../../../lib/prisma.js';
import { createTripayTransaction } from '../../../../../../packages/shared/tripay.js';
import {
  OWNER_WORKER_ID,
  normalizeGroupJid,
  validateGroupJid
} from '../../../lib/provisioning.js';

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { planId, method = 'QRIS', groupJid } = await req.json();
    const plan = await prisma.plan.findUnique({ where: { id: planId } });
    if (!plan || !plan.isActive || plan.priceIdr <= 0) {
      return NextResponse.json({ error: 'Paket tidak valid untuk checkout.' }, { status: 400 });
    }

    let normalizedGroupJid = null;
    if (plan.type === 'SEWA_BOT') {
      normalizedGroupJid = normalizeGroupJid(groupJid);
      const invalidGroup = validateGroupJid(normalizedGroupJid);
      if (invalidGroup) {
        return NextResponse.json({ error: invalidGroup }, { status: 400 });
      }
      const existingRental = await prisma.groupRental.findUnique({
        where: { workerId_groupJid: { workerId: OWNER_WORKER_ID, groupJid: normalizedGroupJid } },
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
    }

    const orderId = `ARB-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const tripayRes = await createTripayTransaction({
      method,
      merchantRef: orderId,
      amount: plan.priceIdr,
      customerName: session.user.name || 'ArabsBot User',
      customerEmail: session.user.email,
      orderItems: [{ sku: plan.slug, name: plan.name, price: plan.priceIdr, quantity: 1 }],
      returnUrl: `${process.env.NEXTAUTH_URL || 'https://arabkoding.my.id'}/dashboard`
    });

    const reference = tripayRes?.data?.reference || null;
    // Transaction has no metadata column; carry the SEWA_BOT group JID in gatewayRef
    // so the webhook can create the rental after payment.
    const gatewayRef = normalizedGroupJid
      ? JSON.stringify({ reference, groupJid: normalizedGroupJid })
      : reference;

    const tx = await prisma.transaction.create({
      data: {
        userId: session.user.id,
        planId: plan.id,
        orderId,
        gatewayRef,
        amountIdr: plan.priceIdr,
        status: 'PENDING',
        checkoutUrl: tripayRes?.data?.checkout_url || null
      }
    });

    return NextResponse.json({ ok: true, transaction: tx, tripay: tripayRes?.data });
  } catch (err) {
    console.error('[checkout POST]', err);
    return NextResponse.json({ error: 'Checkout gagal' }, { status: 500 });
  }
}
