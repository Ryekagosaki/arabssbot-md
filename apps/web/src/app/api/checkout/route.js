import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth.js';
import { prisma } from '../../../lib/prisma.js';
import { createTripayTransaction } from '../../../../../packages/shared/tripay.js';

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
    if (plan.type === 'SEWA_BOT' && !String(groupJid || '').endsWith('@g.us')) {
      return NextResponse.json(
        { error: 'Group JID wajib berakhiran @g.us untuk paket Sewa Bot.' },
        { status: 400 }
      );
    }

    const merchantRef = `ARB-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const tripayRes = await createTripayTransaction({
      method,
      merchantRef,
      amount: plan.priceIdr,
      customerName: session.user.name || 'ArabsBot User',
      customerEmail: session.user.email,
      orderItems: [{ sku: plan.slug, name: plan.name, price: plan.priceIdr, quantity: 1 }],
      returnUrl: `${process.env.NEXTAUTH_URL || 'https://arabkoding.my.id'}/dashboard`
    });

    const tx = await prisma.transaction.create({
      data: {
        userId: session.user.id,
        planId: plan.id,
        merchantRef,
        tripayRef: tripayRes?.data?.reference || null,
        amountIdr: plan.priceIdr,
        status: 'UNPAID',
        paymentUrl: tripayRes?.data?.checkout_url || null,
        metadata: groupJid ? { groupJid } : undefined
      }
    });

    return NextResponse.json({ ok: true, transaction: tx, tripay: tripayRes?.data });
  } catch (err) {
    return NextResponse.json({ error: err?.message || 'Checkout gagal' }, { status: 500 });
  }
}
