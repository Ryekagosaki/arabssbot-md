import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.ORCHESTRATOR_PORT || 4000);
const SECRET = process.env.INTERNAL_API_SECRET || process.env.ORCHESTRATOR_SECRET || "dev-internal-secret";
if (process.env.NODE_ENV === "production" && SECRET === "dev-internal-secret") {
  console.error("[orchestrator] FATAL: INTERNAL_API_SECRET / ORCHESTRATOR_SECRET wajib diset di production.");
  process.exit(1);
}
const MAX_SLOTS = Number(process.env.MAX_JADIBOT_SLOTS || 20);
const ROOT_DIR = path.resolve(__dirname, "../..");

const workers = new Map();

function terminateChild(tenantId, child, reason) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  try {
    child.kill("SIGTERM");
  } catch (err) {
    console.warn(`[orchestrator] gagal stop tenant ${tenantId} (${reason}):`, err.message);
  }
}

function broadcast(tenantId, event, data) {
  const w = workers.get(tenantId);
  if (!w) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of w.listeners) {
    try {
      res.write(payload);
    } catch (err) {
      console.warn(`[orchestrator] SSE write gagal untuk tenant ${tenantId}:`, err.message);
      w.listeners.delete(res);
    }
  }
}

function normalizePairingCode(code) {
  const digits = String(code || "").replace(/-/g, "");
  if (digits.length === 8) return digits.slice(0, 4) + "-" + digits.slice(4);
  return code;
}

async function syncInstance(tenantId, status, pairingCode) {
  // Hanya sinkronkan instance JADIBOT (tenantId adalah cuid BotInstance, bukan 'default')
  if (!tenantId || tenantId === "default") return;
  const webUrl = process.env.WEB_INTERNAL_URL || "http://127.0.0.1:3000";
  try {
    await fetch(`${webUrl}/api/internal/instances/${tenantId}/status`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-secret": SECRET,
      },
      body: JSON.stringify({ status, pairingCode }),
    });
  } catch (err) {
    console.warn(`[orchestrator] gagal sync instance ${tenantId} ke web:`, err.message);
  }
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = "", done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    req.on("data", (c) => { raw += c; if (raw.length > 1e6) { req.destroy(); finish({}); } });
    req.on("end", () => { try { finish(JSON.parse(raw || "{}")); } catch (err) { console.warn("[orchestrator] invalid JSON:", err.message); finish({}); } });
    req.on("error", (err) => { console.warn("[orchestrator] req error:", err.message); finish({}); });
    req.on("close", () => finish({}));
  });
}

function waitChildExit(child, ms = 3000) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((r) => {
    const t = setTimeout(r, ms);
    child.once("exit", () => { clearTimeout(t); r(); });
  });
}

/**
 * Spawn worker bot untuk tenant. Digunakan baik oleh POST /instances/start
 * maupun restoreActiveSessions() agar logika spawn seragam.
 */
function spawnTenantWorker(tenantId, phoneNumber, expiredAtMs, isSewaBot = false, config = {}) {
  const authDir = path.join(ROOT_DIR, "data", "tenants", tenantId, "auth");
  fs.mkdirSync(authDir, { recursive: true });

  const entry = {
    child: null,
    status: "PAIRING",
    phoneNumber,
    pairingCode: null,
    expiredAtMs,
    listeners: workers.get(tenantId)?.listeners || new Set(),
    isSewaBot,
    config,
  };

  const child = spawn(process.execPath, ["--expose-gc", "src/index.js"], {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      TENANT_ID: tenantId,
      PAIRING_PHONE: phoneNumber,
      WEB_INTERNAL_URL: process.env.WEB_INTERNAL_URL || "http://127.0.0.1:3000",
      INTERNAL_API_SECRET: SECRET,
      AUTH_DIR: authDir,
      SUB_EXPIRED_AT_MS: String(expiredAtMs),
      BOT_NAME: String(config.botName || process.env.BOT_NAME || "ArabssBot MD"),
      BOT_PREFIX: String(config.prefix || process.env.BOT_PREFIX || "."),
      API_KEYS: config.apiKeys ? JSON.stringify(config.apiKeys) : "",
    },
    stdio: ["pipe", "pipe", "pipe"]
  });

  entry.child = child;
  child.stdin?.on("error", (err) => console.warn(`[orchestrator] stdin error tenant ${tenantId}:`, err.message));

  child.stdout.on("data", (chunk) => {
    const txt = chunk.toString();
    const codeMatch = txt.match(/KODE PAIRING KAMU:\s*([A-Z0-9-]{8,9})/i);
    if (codeMatch) {
      const rawCode = codeMatch[1];
      entry.pairingCode = normalizePairingCode(rawCode);
      broadcast(tenantId, "pairing", { pairingCode: entry.pairingCode });
      syncInstance(tenantId, entry.status, entry.pairingCode);
    }
    if (entry.status !== "CONNECTED" && /\b(bot connected|terhubung|connection open)\b/i.test(txt) && !/\bdisconnected\b/i.test(txt)) {
      entry.status = "CONNECTED";
      broadcast(tenantId, "status", { status: "CONNECTED" });
      syncInstance(tenantId, entry.status, entry.pairingCode);
    }
  });

  child.stderr.on("data", (chunk) => {
    const txt = chunk.toString();
    if (/fatal|uncaught|exception/i.test(txt)) {
      entry.status = "ERROR";
      broadcast(tenantId, "status", { status: "ERROR", error: txt.slice(0, 500) });
      syncInstance(tenantId, entry.status, entry.pairingCode);
    }
  });

  child.on("exit", () => {
    if (workers.get(tenantId)?.child === child) {
      entry.status = "STOPPED";
      broadcast(tenantId, "status", { status: "STOPPED" });
      syncInstance(tenantId, entry.status, entry.pairingCode);
      workers.delete(tenantId);
    }
  });

  return entry;
}

/**
 * Auto-restore session aktif saat orchestrator boot.
 * Panggil web /api/internal/instances/active, lalu spawn ulang worker default (SEWA_BOT)
 * dan setiap jadibot aktif yang folder auth-nya sudah ada (creds.json).
 * Retry dengan backoff jika web belum siap.
 */
async function restoreActiveSessions() {
  const webUrl = process.env.WEB_INTERNAL_URL || "http://127.0.0.1:3000";
  const maxAttempts = 10;
  let attempt = 0;

  while (attempt < maxAttempts) {
    attempt++;
    try {
      const res = await fetch(`${webUrl}/api/internal/instances/active`, {
        headers: { "x-internal-secret": SECRET },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`web responded ${res.status}`);

      const data = await res.json();

      // Restore worker default (SEWA_BOT) jika ada rental aktif dan owner phone tersedia.
      if (data.hasActiveSewaBot && data.ownerPhone && !workers.has("default")) {
        console.log(`[orchestrator] restore SEWA_BOT worker (default) untuk nomor ${data.ownerPhone}`);
        workers.set("default", spawnTenantWorker("default", data.ownerPhone, 0, true, {}));
      }

      // Restore setiap jadibot aktif yang authDir-nya sudah ada (creds.json).
      for (const inst of (data.jadibot || [])) {
        if (!inst.id || workers.has(inst.id)) continue;
        const authDir = path.join(ROOT_DIR, "data", "tenants", inst.id, "auth");
        const credsPath = path.join(authDir, "creds.json");
        let credsExist = false;
        try { credsExist = fs.existsSync(credsPath); } catch { credsExist = false; }
        if (!credsExist) continue;
        const expiredAtMs = inst.expiredAt ? new Date(inst.expiredAt).getTime() : 0;
        if (expiredAtMs > 0 && Date.now() > expiredAtMs) continue;
        console.log(`[orchestrator] restore JADIBOT worker ${inst.id} (${inst.phoneNumber})`);
        workers.set(inst.id, spawnTenantWorker(inst.id, inst.phoneNumber || "", expiredAtMs, false, {}));
      }

      console.log(`[orchestrator] restoreActiveSessions selesai (percobaan ${attempt})`);
      return;
    } catch (err) {
      console.warn(`[orchestrator] restoreActiveSessions gagal (percobaan ${attempt}/${maxAttempts}):`, err?.message || err);
      const backoffMs = Math.min(1000 * attempt, 10000);
      await new Promise((r) => setTimeout(r, backoffMs));
    }
  }
  console.warn('[orchestrator] restoreActiveSessions gagal setelah semua percobaan, web mungkin belum siap.');
}

setInterval(() => {
  const now = Date.now();
  for (const [tid, w] of workers.entries()) {
    if (w.expiredAtMs > 0 && now > w.expiredAtMs) {
      w.status = "EXPIRED";
      broadcast(tid, "status", { status: "EXPIRED" });
      syncInstance(tid, w.status, w.pairingCode);
      terminateChild(tid, w.child, "expired");
      workers.delete(tid);
    }
  }
}, 60 * 1000).unref();

// Cron sinkronisasi expired: panggil web /api/internal/cron/expire setiap 15 menit.
// Berjalan di proses orchestrator (panjang umur) agar tidak terpengaruh serverless web.
setInterval(async () => {
  const webUrl = process.env.WEB_INTERNAL_URL || "http://127.0.0.1:3000";
  try {
    const r = await fetch(`${webUrl}/api/internal/cron/expire`, {
      method: "POST",
      headers: { "x-internal-secret": SECRET, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) console.warn("[orchestrator] cron expire HTTP", r.status);
  } catch (err) {
    console.warn("[orchestrator] cron expire panggilan gagal:", err?.message || err);
  }
}, 15 * 60 * 1000).unref();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);

  if (url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, active: workers.size, max: MAX_SLOTS }));
    return;
  }

  if (req.headers["x-internal-secret"] !== SECRET) {
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Unauthorized" }));
    return;
  }

  if (req.method === "GET" && url.pathname === "/slots") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      active: workers.size,
      max: MAX_SLOTS,
      available: Math.max(0, MAX_SLOTS - workers.size),
      instances: [...workers.entries()].map(([id, w]) => ({
        tenantId: id,
        status: w.status,
        phoneNumber: w.phoneNumber,
        expiredAtMs: w.expiredAtMs
      }))
    }));
    return;
  }

  if (req.method === "POST" && url.pathname === "/instances/start") {
    const body = await readBody(req);
    const tenantId = String(body.tenantId || "").trim();
    const phoneNumber = String(body.phoneNumber || "").replace(/[^0-9]/g, "");
    const expiredAtMs = Number(body.expiredAtMs || 0);
    const config = body.config && typeof body.config === 'object' && !Array.isArray(body.config)
      ? body.config
      : {
          botName: body.botName || undefined,
          prefix: body.prefix || undefined,
          apiKeys: body.apiKeys || {},
        };

    if (!tenantId || !phoneNumber || !/^[a-zA-Z0-9_-]+$/.test(tenantId)) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "tenantId tidak valid atau phoneNumber wajib diisi" }));
      return;
    }

    if (expiredAtMs > 0 && Date.now() > expiredAtMs) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Masa aktif langganan/trial sudah habis" }));
      return;
    }

    const jadibotCount = [...workers.keys()].filter((k) => k !== "default").length;
    if (tenantId !== "default" && !workers.has(tenantId) && jadibotCount >= MAX_SLOTS) {
      res.writeHead(429, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: `Slot penuh (${jadibotCount}/${MAX_SLOTS} Jadibot aktif)` }));
      return;
    }

    if (workers.has(tenantId)) {
      const oldChild = workers.get(tenantId).child;
      terminateChild(tenantId, oldChild, "restart");
      await waitChildExit(oldChild, 3000);
    }

    const entry = spawnTenantWorker(tenantId, phoneNumber, expiredAtMs, false, config);
    workers.set(tenantId, entry);

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, tenantId, status: entry.status }));
    return;
  }

  const stopMatch = url.pathname.match(/^\/instances\/([^/]+)\/stop$/);
  if (req.method === "POST" && stopMatch) {
    const tid = stopMatch[1];
    const w = workers.get(tid);
    if (w) {
      w.status = "STOPPED";
      broadcast(tid, "status", { status: "STOPPED" });
      syncInstance(tid, "STOPPED", w.pairingCode);
      terminateChild(tid, w.child, "stop");
      workers.delete(tid);
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, tenantId: tid, status: "STOPPED" }));
    return;
  }

  // Teruskan pesan pengingat ke worker default (SEWA_BOT) melalui stdin.
  if (req.method === "POST" && url.pathname === "/notify") {
    const body = await readBody(req);
    const { to, text } = body;
    if (!to || !text) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "to dan text wajib diisi" }));
      return;
    }
    const w = workers.get("default");
    if (!w || w.status !== "CONNECTED" || !w.child?.stdin?.writable || w.child.stdin.destroyed) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, reason: "Owner worker offline" }));
      return;
    }
    try {
      w.child.stdin.write(JSON.stringify({ type: "REMINDER", to: String(to), text: String(text) }) + "\n");
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, reason: err?.message || "gagal kirim ke worker" }));
    }
    return;
  }

  const streamMatch = url.pathname.match(/^\/instances\/([^/]+)\/stream$/);
  if (req.method === "GET" && streamMatch) {
    const tid = streamMatch[1];
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no"
    });
    const w = workers.get(tid);
    if (!w) {
      res.write(`event: status\ndata: ${JSON.stringify({ status: "STOPPED" })}\n\n`);
      res.end();
      return;
    }
    w.listeners.add(res);
    res.write(`event: status\ndata: ${JSON.stringify({ status: w.status, pairingCode: w.pairingCode })}\n\n`);
    req.on("close", () => w.listeners.delete(res));
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not Found" }));
});

if (process.argv[1] && process.argv[1].endsWith("server.js")) {
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`🎛️ Orchestrator aktif di port ${PORT} (Max Jadibot: ${MAX_SLOTS})`);
    restoreActiveSessions();
  });
}

function shutdown(signal) {
  console.log(`Orchestrator menerima ${signal}, menghentikan ${workers.size} child process bot...`);
  for (const [tid, w] of workers.entries()) {
    terminateChild(tid, w.child, signal);
    broadcast(tid, "status", { status: "STOPPED" });
    for (const l of w.listeners) { try { l.end(); } catch (err) { console.warn("[orchestrator] SSE close:", err.message); } }
    w.listeners.clear();
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
