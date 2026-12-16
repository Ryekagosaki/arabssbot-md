import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../../lib/prisma.js';
import { provisionFreeTrialIfEligible } from '../../../../lib/trial.js';

export async function POST(req) {
  try {
    const body = await req.json();
    const { email, password, name } = body;
    const cleanEmail = String(email || '').toLowerCase().trim();

    // Validasi format email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return NextResponse.json({ error: 'Format email tidak valid' }, { status: 400 });
    }

    if (!cleanEmail || !password || password.length < 6) {
      return NextResponse.json(
        { error: 'Email wajib diisi & password minimal 6 karakter.' },
        { status: 400 }
      );
    }

    const exists = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (exists) {
      return NextResponse.json({ error: 'Email sudah terdaftar.' }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        email: cleanEmail,
        name: String(name || cleanEmail.split('@')[0]).trim(),
        passwordHash,
        role: 'USER'
      }
    });

    const trialSub = await provisionFreeTrialIfEligible(user.id);
    return NextResponse.json(
      { ok: true, userId: user.id, trialGranted: Boolean(trialSub) },
      { status: 201 }
    );
  } catch (err) {
    console.error('[register POST]', err);
    return NextResponse.json({ error: 'Register gagal' }, { status: 500 });
  }
}
