import { prisma } from './prisma.js';

/**
 * Otomatis kasih 1x Free Trial Jadibot (24 jam) saat user pertama kali daftar/login.
 */
export async function provisionFreeTrialIfEligible(userId) {
  const trialPlan = await prisma.plan.findFirst({
    where: { type: 'JADIBOT', priceIdr: 0, isActive: true }
  });
  if (!trialPlan) return null;

  const existingTrial = await prisma.subscription.findFirst({
    where: { userId, plan: { priceIdr: 0 } },
    select: { id: true }
  });
  if (existingTrial) {
    await prisma.user.updateMany({
      where: { id: userId, hasUsedTrial: false },
      data: { hasUsedTrial: true }
    });
    return null;
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  return prisma.$transaction(async (tx) => {
    const claim = await tx.user.updateMany({
      where: { id: userId, hasUsedTrial: false },
      data: { hasUsedTrial: true }
    });
    if (claim.count !== 1) return null;

    return tx.subscription.create({
      data: {
        userId,
        planId: trialPlan.id,
        status: 'ACTIVE',
        expiredAt: expiresAt
      }
    });
  });
}
