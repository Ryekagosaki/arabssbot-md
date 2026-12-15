import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const PLANS = [
  { slug: "jadibot-trial-1d", name: "Free Trial Jadibot (24 Jam)", type: "JADIBOT", priceIdr: 0, durationDays: 1, isTrial: true, dailyAiLimit: 15, dailyDlLimit: 20 },
  { slug: "sewa-bot-1m", name: "Sewa Bot Grup (1 Bulan)", type: "SEWA_BOT", priceIdr: 15000, durationDays: 30, isTrial: false, dailyAiLimit: 40, dailyDlLimit: 60 },
  { slug: "sewa-bot-3m", name: "Sewa Bot Grup (3 Bulan)", type: "SEWA_BOT", priceIdr: 40000, durationDays: 90, isTrial: false, dailyAiLimit: 60, dailyDlLimit: 100 },
  { slug: "sewa-bot-6m", name: "Sewa Bot Grup (6 Bulan Maks)", type: "SEWA_BOT", priceIdr: 75000, durationDays: 180, isTrial: false, dailyAiLimit: 100, dailyDlLimit: 150 },
  { slug: "jadibot-1m", name: "Jadibot Nomor Sendiri (1 Bulan)", type: "JADIBOT", priceIdr: 35000, durationDays: 30, isTrial: false, dailyAiLimit: 80, dailyDlLimit: 120 },
  { slug: "jadibot-3m", name: "Jadibot Nomor Sendiri (3 Bulan)", type: "JADIBOT", priceIdr: 95000, durationDays: 90, isTrial: false, dailyAiLimit: 120, dailyDlLimit: 200 },
  { slug: "jadibot-6m", name: "Jadibot Nomor Sendiri (6 Bulan Maks)", type: "JADIBOT", priceIdr: 175000, durationDays: 180, isTrial: false, dailyAiLimit: 200, dailyDlLimit: 350 }
];

for (const p of PLANS) {
  await prisma.plan.upsert({ where: { slug: p.slug }, update: p, create: p });
}
console.log(`✅ Seeded ${PLANS.length} plans.`);
await prisma.$disconnect();
