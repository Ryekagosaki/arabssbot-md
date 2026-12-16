import { NextResponse } from 'next/server';
import { prisma } from '../../../../../lib/prisma.js';
import { OWNER_WORKER_ID } from '../../../../../lib/provisioning.js';

export const dynamic = 'force-dynamic';

const AI_COMMANDS = new Set([
  "ai","gpt","gemini","copilot","assistant","profesor","psikolog","ustadz","kodingai","pacarai",
  "ringkas","parafrase","perbaiki","translateai","buatemail","buatcaption","buatsurat","buatpuisi","buatcerpen","buatpidato",
  "jelaskan","debugai","reviewkode","buatregex","buatsql","ideproyek","flashcard","kuisai","analogi","roadmap",
  "imgai","animeai","logoai","posterai","avatarai","promptimg","promptvideo","promptmidjourney","promptsd","enhanceprompt",
  "idekonten","hooktiktok","scriptreels","judulyt","namabrand","slogan","swot","pitchdeck","risetpasar","personauser"
]);

// Command downloader (src/commands/downloader.js + registry.js): konsumsi kuota DL harian.
const DL_COMMANDS = new Set([
  "ttmp4","tthd","ttmp3","ttslide","ttinfo","ttuser","ttstalk","ttsearch",
  "ytmp4","ytmp3","ytshort","ytthumb","ytinfo","ytaudio","ytdoc",
  "ig","igreels","igfoto","igaudio","igstory","igtv",
  "fb","fbhd","fbreels",
  "threads","threadsvid",
  "twitter","ximg",
  "reddit",
  "pinterest","pinvid",
  "snackvideo","likee","soundcloud",
  "spotifydl","capcut","bilibili","dailymotion",
  "gitclone","npmtgz","mediafire","gdrive","sfile","kraken",
  "apkdl","gethtml","getjson","getimg","getvid","directdl",
  "tiktok","tt","aio"
]);

const VALID_CATEGORIES = new Set(['ai', 'dl', 'general']);

function commandCategory(cmd) {
  const clean = String(cmd || '').trim().toLowerCase().replace(/^\./, '');
  if (AI_COMMANDS.has(clean)) return 'ai';
  if (DL_COMMANDS.has(clean)) return 'dl';
  return 'general';
}

function dateYmdWIB() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export async function POST(req) {
  const secret = req.headers.get('x-internal-secret');
  if (!secret || secret !== process.env.ORCHESTRATOR_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Body JSON tidak valid' }, { status: 400 }); }

  const { tenantId, groupJid, command, commandCategory: explicitCategory } = body;
  if (!tenantId) return NextResponse.json({ error: 'tenantId wajib diisi' }, { status: 400 });
  const rawCategory = VALID_CATEGORIES.has(explicitCategory) ? explicitCategory : null;
  const category = rawCategory || (command ? commandCategory(command) : 'general');

  let subscriptionId;
  let plan;

  // === Mode SEWA_BOT (tenantId === "default") ===
  if (tenantId === 'default') {
    if (!groupJid || !String(groupJid).endsWith('@g.us')) {
      return NextResponse.json({ error: 'groupJid wajib diisi dan berakhiran @g.us untuk mode SEWA_BOT' }, { status: 400 });
    }
    const rental = await prisma.groupRental.findUnique({
      where: { workerId_groupJid: { workerId: OWNER_WORKER_ID, groupJid } },
      include: {
        subscription: {
          select: {
            id: true,
            status: true,
            expiredAt: true,
            plan: { select: { id: true, dailyAiLimit: true, dailyDlLimit: true } }
          }
        }
      }
    });
    const now = new Date();
    if (!rental || !rental.expiredAt || rental.expiredAt <= now) {
      return NextResponse.json({ allowed: false, reason: "Masa sewa bot untuk grup ini tidak aktif/habis." }, { status: 200 });
    }
    const sub = rental.subscription;
    if (sub.status !== "ACTIVE" || !sub.expiredAt || sub.expiredAt <= now) {
      return NextResponse.json({ allowed: false, reason: 'Masa sewa bot untuk grup ini tidak aktif/habis.' }, { status: 200 });
    }
    if (!sub.plan) {
      return NextResponse.json({ error: 'Paket tidak ditemukan pada rental grup ini.' }, { status: 500 });
    }
    subscriptionId = sub.id;
    plan = sub.plan;
  } else {
    // === Mode JADIBOT ===
    const instance = await prisma.botInstance.findUnique({
      where: { id: tenantId },
      include: {
        subscription: {
          select: {
            id: true,
            status: true,
            expiredAt: true,
            plan: { select: { id: true, dailyAiLimit: true, dailyDlLimit: true } }
          }
        }
      }
    });
    if (!instance) {
      return NextResponse.json({ error: 'BotInstance tidak ditemukan' }, { status: 404 });
    }
    const sub = instance.subscription;
    const now = new Date();
    if (sub.status !== 'ACTIVE' || !sub.expiredAt || sub.expiredAt <= now) {
      return NextResponse.json({ allowed: false, reason: 'Langganan bot tidak aktif atau sudah expired.' }, { status: 200 });
    }
    if (!sub.plan) {
      return NextResponse.json({ error: 'Paket tidak ditemukan pada instance ini.' }, { status: 500 });
    }
    subscriptionId = sub.id;
    plan = sub.plan;
  }

  // === Cek limit kuota harian per kategori sebelum increment ===
  const dateYmd = dateYmdWIB();
  const dailyAiLimit = plan?.dailyAiLimit ?? 30;
  const dailyDlLimit = plan?.dailyDlLimit ?? 50;
  const existingCounter = await prisma.usageCounter.findUnique({
    where: { subscriptionId_dateYmd: { subscriptionId, dateYmd } },
  });
  const aiUsed = existingCounter?.aiUsed ?? 0;
  const dlUsed = existingCounter?.dlUsed ?? 0;

  if (category === "ai" && aiUsed >= dailyAiLimit) {
    return NextResponse.json({
      allowed: false,
      reason: `Kuota harian AI paket kamu sudah habis (${aiUsed}/${dailyAiLimit}).`,
    }, { status: 200 });
  }
  if (category === "dl" && dlUsed >= dailyDlLimit) {
    return NextResponse.json({
      allowed: false,
      reason: `Kuota harian Downloader paket kamu sudah habis (${dlUsed}/${dailyDlLimit}).`,
    }, { status: 200 });
  }

  try {
    await prisma.usageCounter.upsert({
      where: { subscriptionId_dateYmd: { subscriptionId, dateYmd } },
      create: {
        subscriptionId,
        dateYmd,
        cmdTotal: 1,
        aiUsed: category === "ai" ? 1 : 0,
        dlUsed: category === "dl" ? 1 : 0,
      },
      update: {
        cmdTotal: { increment: 1 },
        aiUsed: category === "ai" ? { increment: 1 } : undefined,
        dlUsed: category === "dl" ? { increment: 1 } : undefined,
      },
    });
  } catch (err) {
    console.warn("[tenant/authorize] gagal increment UsageCounter:", err?.message || err);
  }

  return NextResponse.json({ allowed: true }, { status: 200 });
}
