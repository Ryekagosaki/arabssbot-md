import { prisma } from './prisma.js';

// BotInstance has no userId column; ownership comes from its subscription.
export async function findOwnedInstance(id, userId, role) {
  const instance = await prisma.botInstance.findUnique({
    where: { id },
    include: { subscription: { select: { userId: true, status: true, expiredAt: true } } }
  });
  if (!instance) return { error: 'Instance tidak ditemukan', status: 404 };
  if (instance.subscription.userId !== userId && role !== 'SUPERADMIN') {
    return { error: 'Forbidden', status: 403 };
  }
  return { instance };
}
