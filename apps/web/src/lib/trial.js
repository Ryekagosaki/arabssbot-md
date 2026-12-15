import { prisma } from './prisma.js';

/**
 * Otomatis kasih 1x Free Trial Jadibot (24 jam) saat user pertama kali daftar/login.
 */
export async function provisionFreeTrialIfEligible(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.hasUsedTrial) return null;

  const trialPlan = await prisma.plan.findFirst({
    where: { type: 'JADIBOT', priceIdr: 0, isActive: true }
  });
  if (!trialPlan) return null;

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const [sub] = await prisma.$transaction([
    prisma.subscription.create({
      data: {
        userId: user.id,
        planId: trialPlan.id,
        status: 'ACTIVE',
        startsAt: now,
        expiresAt
      }
    }),
    prisma.user.update({
      where: { id: user.id },
      data: { hasUsedTrial: true }
    })
  ]);

  return sub;
}
