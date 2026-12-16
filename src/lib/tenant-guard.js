const SUPERADMIN_ONLY = new Set([
  "eval", "evaljs", "exec", "setenv", "getenv", "backupconfig",
  "addowner", "delowner", "bc", "bcgc", "restart", "shutdown"
]);

const WEB_INTERNAL_URL = process.env.WEB_INTERNAL_URL || "http://127.0.0.1:3000";
const INTERNAL_SECRET = process.env.INTERNAL_API_SECRET || process.env.ORCHESTRATOR_SECRET || "";

// In-memory cache untuk status aktif (allowed: true) agar tidak spam HTTP tiap pesan.
// Key: "${tenantId}:${commandCategory}:${dateYmd}", TTL 60 detik.
const __usageCache = new Map();
const CACHE_TTL_MS = 60 * 1000;

function __cacheKey(tenantId, groupJid, commandCategory) {
  const d = new Date();
  const dateYmd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return `${tenantId}:${groupJid || "dm"}:${commandCategory}:${dateYmd}`;
}

export function categorizeCommand(cmd) {
  const AI_COMMANDS = new Set([
    "ai","gpt","gemini","copilot","assistant","profesor","psikolog","ustadz","kodingai","pacarai",
    "ringkas","parafrase","perbaiki","translateai","buatemail","buatcaption","buatsurat","buatpuisi","buatcerpen","buatpidato",
    "jelaskan","debugai","reviewkode","buatregex","buatsql","ideproyek","flashcard","kuisai","analogi","roadmap",
    "imgai","animeai","logoai","posterai","avatarai","promptimg","promptvideo","promptmidjourney","promptsd","enhanceprompt",
    "idekonten","hooktiktok","scriptreels","judulyt","namabrand","slogan","swot","pitchdeck","risetpasar","personauser"
  ]);
  const c = String(cmd ?? "").toLowerCase();
  if (AI_COMMANDS.has(c)) return "ai";
  const DL_COMMANDS = new Set([
    "ttmp4","tthd","ttmp3","ttslide","ttinfo","ttuser","ttstalk","ttsearch",
    "ytmp4","ytmp3","ytshort","ytthumb","ytinfo","ytaudio","ytdoc",
    "ig","igreels","igfoto","igaudio","igstory","igtv",
    "fb","fbhd","fbreels","threads","threadsvid","twitter","ximg","reddit",
    "pinterest","pinvid","snackvideo","likee","soundcloud","spotifydl","capcut",
    "bilibili","dailymotion","gitclone","npmtgz","mediafire","gdrive","sfile",
    "kraken","apkdl","gethtml","getjson","getimg","getvid","directdl","tiktok","tt","aio"
  ]);
  if (DL_COMMANDS.has(c)) return "dl";
  return "general";
}

export function checkTenantCommandPolicy(cmd) {
  const tenantId = process.env.TENANT_ID || "";
  if (!tenantId) return { allowed: true, isTenantMode: false };

  if (SUPERADMIN_ONLY.has(String(cmd ?? "").toLowerCase())) {
    return { allowed: false, reason: "🔒 Perintah sistem ini dikunci khusus SuperAdmin." };
  }

  const exp = Number(process.env.SUB_EXPIRED_AT_MS || 0);
  if (exp > 0 && Date.now() > exp) {
    return { allowed: false, reason: "⏳ Masa aktif sewa/trial 24 jam sudah habis. Perpanjang di https://arabkoding.my.id" };
  }

  return { allowed: true, isTenantMode: true };
}

/**
 * Pengecekan usage & authorize ke web (internal API).
 * Fail-open: jika web unreachable, log warning dan biarkan command lanjut (tidak mengganggu layanan).
 * Memakai in-memory cache 60 detik untuk status allowed agar tidak spam HTTP tiap pesan.
 */
export async function checkTenantUsage({ tenantId, groupJid, commandCategory }) {
  if (!tenantId) return { allowed: true, isTenantMode: false };

  const category = commandCategory || 'general';

  // SuperAdmin-only command tidak diperbolehkan untuk tenant.
  // (command dievaluasi di registry.js terlebih dahulu via checkTenantCommandPolicy)

  const key = __cacheKey(tenantId, groupJid, category);
  const now = Date.now();
  const cached = __usageCache.get(key);
  if (cached && cached.expiresAt > now && (category === "general" || !cached.value.allowed)) {
    return cached.value;
  }

  if (!INTERNAL_SECRET) {
    console.warn('[tenant-guard] INTERNAL_API_SECRET/ORCHESTRATOR_SECRET tidak di-set, skip authorize ke web.');
    return { allowed: true, isTenantMode: true };
  }

  try {
    const res = await fetch(`${WEB_INTERNAL_URL}/api/internal/tenant/authorize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-secret': INTERNAL_SECRET,
      },
      body: JSON.stringify({ tenantId, groupJid, commandCategory: category }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      console.warn(`[tenant-guard] authorize endpoint HTTP ${res.status}, fail-open`);
      return { allowed: true, isTenantMode: true };
    }

    const data = await res.json();
    const result = { allowed: Boolean(data.allowed), reason: data.reason || null, isTenantMode: true };
    if (category === "general" || !result.allowed) {
      __usageCache.set(key, { value: result, expiresAt: now + CACHE_TTL_MS });
    }
    return result;
  } catch (err) {
    console.warn(`[tenant-guard] authorize endpoint unreachable (${err?.message || err}), fail-open`);
    return { allowed: true, isTenantMode: true };
  }
}
