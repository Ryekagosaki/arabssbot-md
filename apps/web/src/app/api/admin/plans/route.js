import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../../lib/auth.js';
import { prisma } from '../../../../lib/prisma.js';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (session?.user?.role !== 'SUPERADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const plans = await prisma.plan.findMany({ orderBy: { priceIdr: 'asc' } });
    return NextResponse.json({ plans });
  } catch (err) {
    console.error('[admin/plans GET]', err);
    return NextResponse.json({ error: 'Gagal memuat daftar paket' }, { status: 500 });
  }
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== 'SUPERADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body;
  try {
    body = await req.json();
  } catch (_err) {
    return NextResponse.json({ error: 'Body tidak valid' }, { status: 400 });
  }
  if (body.action === 'TOGGLE' && body.planId) {
    try {
      const existing = await prisma.plan.findUnique({ where: { id: body.planId } });
      if (!existing) return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
      const updated = await prisma.plan.update({
        where: { id: existing.id },
        data: { isActive: !existing.isActive }
      });
      return NextResponse.json({ ok: true, plan: updated });
    } catch (err) {
      console.error('[admin/plans TOGGLE]', err);
      return NextResponse.json({ error: 'Gagal mengubah status paket' }, { status: 500 });
    }
  }

  const durationInput = Number(body.durationDays ?? 30);
  const priceInput = Number(body.priceIdr ?? 0);
  const aiLimitInput = Number(body.dailyAiLimit ?? 30);
  const dlLimitInput = Number(body.dailyDlLimit ?? 50);

  if (
    !Number.isInteger(durationInput) ||
    durationInput < 1 ||
    durationInput > 180
  ) {
    return NextResponse.json(
      { error: 'Durasi paket harus antara 1 sampai 180 hari.' },
      { status: 400 }
    );
  }

  if (!Number.isInteger(priceInput) || priceInput < 0) {
    return NextResponse.json(
      { error: 'Harga paket tidak valid.' },
      { status: 400 }
    );
  }

  if (!Number.isInteger(aiLimitInput) || aiLimitInput < 0) {
    return NextResponse.json(
      { error: 'Kuota AI tidak valid.' },
      { status: 400 }
    );
  }

  if (!Number.isInteger(dlLimitInput) || dlLimitInput < 0) {
    return NextResponse.json(
      { error: 'Kuota download tidak valid.' },
      { status: 400 }
    );
  }

  const durationDays = durationInput;
  const priceIdr = priceInput;
  const dailyAiLimit = aiLimitInput;
  const dailyDlLimit = dlLimitInput;
  const type = body.type === 'SEWA_BOT' ? 'SEWA_BOT' : 'JADIBOT';
  const name = String(body.name ?? '').trim();

  if (!name || name.length > 100) {
    return NextResponse.json(
      { error: 'Nama paket wajib diisi dan maksimal 100 karakter.' },
      { status: 400 }
    );
  }
  const slug = String(body.slug || `${type.toLowerCase()}-${durationDays}d-${Date.now()}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-');

  try {
    const plan = await prisma.plan.create({
      data: { slug, name, type, durationDays, priceIdr, dailyAiLimit, dailyDlLimit, isActive: true }
    });
    return NextResponse.json({ ok: true, plan }, { status: 201 });
  } catch (err) {
    console.error('[admin/plans POST]', err);
    if (err?.code === 'P2002') {
      return NextResponse.json({ error: 'Slug paket sudah digunakan.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Gagal membuat paket' }, { status: 500 });
  }
}
