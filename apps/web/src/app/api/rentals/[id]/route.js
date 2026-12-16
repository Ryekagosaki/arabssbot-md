import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../lib/auth.js';
import { prisma } from '../../../../lib/prisma.js';
import { validateGroupJid } from '../../../../lib/provisioning.js';

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rentalId = params.id;
  if (!rentalId) {
    return NextResponse.json({ error: 'Rental ID wajib diisi' }, { status: 400 });
  }

  try {
    const body = await req.json();
    const { groupJid } = body;

    const rental = await prisma.groupRental.findUnique({
      where: { id: rentalId },
      include: {
        subscription: {
          select: {
            id: true,
            userId: true,
            status: true,
            expiredAt: true,
            user: { select: { id: true, email: true, role: true } },
          },
        },
      },
    });

    if (!rental) {
      return NextResponse.json({ error: 'GroupRental tidak ditemukan' }, { status: 404 });
    }

    // Validasi kepemilikan: milik user yang login, atau SUPERADMIN (bisa mengelola semua rental).
    const isOwner = rental.subscription.userId === session.user.id;
    const isAdmin = session.user.role === 'SUPERADMIN';
    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: 'Forbidden: rental bukan milik Anda' }, { status: 403 });
    }

    // Validasi subscription aktif dan belum expired.
    const now = new Date();
    if (rental.subscription.status !== 'ACTIVE' || !rental.subscription.expiredAt || rental.subscription.expiredAt <= now) {
      return NextResponse.json({ error: 'Subscription aktif tidak dapat diubah karena sudah expired.' }, { status: 409 });
    }

    // Validasi groupJid baru wajib berakhiran @g.us.
    const gid = String(groupJid || '').trim().toLowerCase();
    const invalid = validateGroupJid(gid);
    if (invalid) {
      return NextResponse.json({ error: invalid }, { status: 400 });
    }

    // Cek duplikasi (workerId_groupJid unique). Jika sama dengan yang sudah ada, abaikan.
    if (gid === rental.groupJid) {
      return NextResponse.json({ ok: true, rental, message: 'Group JID tidak berubah.' });
    }

    const existing = await prisma.groupRental.findFirst({
      where: { workerId: rental.workerId, groupJid: gid },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ error: 'Group JID sudah digunakan oleh rental lain.' }, { status: 409 });
    }

    const updated = await prisma.groupRental.update({
      where: { id: rentalId },
      data: { groupJid: gid },
    });

    return NextResponse.json({ ok: true, rental: updated });
  } catch (err) {
    console.error('[rentals PATCH]', err);
    return NextResponse.json({ error: 'Gagal mengupdate GroupRental' }, { status: 500 });
  }
}
