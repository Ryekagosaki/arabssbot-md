import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma.js';
import {
  normalizeAdminEmail,
  validateAdminCredentials
} from '../src/lib/admin-seed.js';

export async function seedAdmin() {
  const email = normalizeAdminEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD || '';
  const error = validateAdminCredentials(email, password);
  if (error) throw new Error(`${error}. Set ADMIN_EMAIL dan ADMIN_PASSWORD di environment.`);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing?.role === 'SUPERADMIN') {
    console.log(`seed-admin: ${email} sudah SUPERADMIN.`);
    return { email, changed: false };
  }

  const passwordHash = await bcrypt.hash(password, 12);
  if (existing) {
    if (process.env.ADMIN_PROMOTE !== '1') {
      throw new Error(
        `Email ${email} sudah dipakai USER. Set ADMIN_PROMOTE=1 untuk menaikkan perannya menjadi SUPERADMIN.`
      );
    }
    await prisma.user.update({
      where: { id: existing.id },
      data: { role: 'SUPERADMIN', passwordHash }
    });
    console.log(`seed-admin: ${email} dipromosikan menjadi SUPERADMIN.`);
    return { email, changed: true };
  }

  await prisma.user.create({
    data: { email, name: 'Administrator', passwordHash, role: 'SUPERADMIN' }
  });
  console.log(`seed-admin: SUPERADMIN ${email} dibuat.`);
  return { email, changed: true };
}

if (process.argv[1] && process.argv[1].endsWith('seed-admin.mjs')) {
  try {
    await seedAdmin();
  } catch (err) {
    console.error(`seed-admin gagal: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
