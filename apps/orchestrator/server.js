import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { timingSafeEqual } from "node:crypto";
import { StringDecoder } from "node:string_decoder";

function isValidSecret(incoming) {
  if (typeof incoming !== "string" || !incoming) return false;
  const a = Buffer.from(incoming);
  const b = Buffer.from(SECRET);
  return a.length === b.length && timingSafeEqual(a, b);
}
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load konfigurasi khusus Orchestrator, bukan seluruh apps/web/.env.
const LOCAL_ENV_FILE = path.join(__dirname, ".env");

if (fs.existsSync(LOCAL_ENV_FILE)) {
  if (typeof process.loadEnvFile !== "function") {
    console.error("[orchestrator] FATAL: Node.js minimal 20.12 diperlukan untuk memuat .env.");
    process.exit(1);
  }

  try {
    process.loadEnvFile(LOCAL_ENV_FILE);
    console.log("[orchestrator] konfigurasi lokal berhasil dimuat.");
  } catch (err) {
    console.error("[orchestrator] FATAL: gagal memuat konfigurasi:", err.message);
    process.exit(1);
  }
}

const PORT = Number(process.env.ORCHESTRATOR_PORT || 4000);

// ORCHESTRATOR_SECRET adalah satu-satunya sumber secret kanonis.
// Web API memvalidasi header x-internal-secret terhadap variabel ini.
const SECRET = process.env.ORCHESTRATOR_SECRET;

if (!SECRET || !SECRET.trim()) {
  console.error("[orchestrator] FATAL: ORCHESTRATOR_SECRET wajib diset.");
  process.exit(1);
}

if (
  process.env.INTERNAL_API_SECRET &&
  process.env.INTERNAL_API_SECRET !== SECRET
) {
  console.error("[orchestrator] FATAL: INTERNAL_API_SECRET berbeda dari ORCHESTRATOR_SECRET.");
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
  const compact = String(code || "").replace(/[-\s]/g, "");
  if (!/^[A-Z0-9]{8,9}$/i.test(compact)) return code;
  // Pairing code WhatsApp modern berupa 8 karakter alfanumerik (mis. 3VADKZNC).
  // Format lama 8 digit ditampilkan sebagai AAAA-BBBB agar mudah dibaca.
  if (/^\d{8}$/.test(compact)) return compact.slice(0, 4) + "-" + compact.slice(4);
  return compact.toUpperCase();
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

  // Creds yang belum terdaftar (pairing gagal/expired) selalu ditolak WA dengan
  // 401 saat dipakai ulang. Reset agar restart menghasilkan pairing code baru.
  let resetAuth = false;
  try {
    const credsPath = path.join(authDir, "creds.json");
    if (fs.existsSync(credsPath)) {
      const creds = JSON.parse(fs.readFileSync(credsPath, "utf8"));
      if (creds && creds.registered === false) {
        for (const name of fs.readdirSync(authDir)) {
          fs.rmSync(path.join(authDir, name), { recursive: true, force: true });
        }
        resetAuth = true;
        console.log(`[orchestrator] auth tenant ${tenantId} belum terdaftar; direset untuk pairing baru.`);
      }
    }
  } catch (err) {
    console.warn(`[orchestrator] gagal memeriksa auth tenant ${tenantId}:`, err.message);
  }

  const previousCode = workers.get(tenantId)?.pairingCode || null;
  const entry = {
    child: null,
    status: "PAIRING",
    phoneNumber,
    pairingCode: resetAuth ? null : previousCode,
    terminalStatus: null,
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

  let stdoutBuffer = "";
  child.stdout.on("data", (chunk) => {
    stdoutBuffer += chunk.toString();
    const lines = stdoutBuffer.split(/\r?\n/);
    stdoutBuffer = lines.pop() || "";
    const txt = lines.join("\n");
    const codeMatch = txt.match(/KODE PAIRING KAMU:\s*([A-Z0-9-]{8,9})/i);
    if (codeMatch && codeMatch[1] !== entry.pairingCode) {
      const rawCode = codeMatch[1];
      entry.pairingCode = normalizePairingCode(rawCode);
      console.log(`[orchestrator] pairing code tenant ${tenantId}: ${entry.pairingCode}`);
      broadcast(tenantId, "pairing", { pairingCode: entry.pairingCode });
      broadcast(tenantId, "status", { status: "PAIRING", pairingCode: entry.pairingCode });
      syncInstance(tenantId, "PAIRING", entry.pairingCode);
    }
    if (/sesi logout|logged ?out|ws\.close\s+code 401|code 401/i.test(txt)) {
      entry.status = "ERROR";
      entry.terminalStatus = "ERROR";
      const error = "Sesi WhatsApp tidak valid/logout. Reset pairing diperlukan.";
      broadcast(tenantId, "status", { status: "ERROR", error });
      syncInstance(tenantId, "ERROR", entry.pairingCode);
      console.warn(`[orchestrator] tenant ${tenantId}: ${error}`);
      return;
    }
    if (entry.status !== "CONNECTED" && /\b(bot connected|terhubung|connection open)\b/i.test(txt) && !/\bdisconnected\b/i.test(txt)) {
      entry.status = "CONNECTED";
      broadcast(tenantId, "status", { status: "CONNECTED" });
      syncInstance(tenantId, entry.status, entry.pairingCode);
    }
  });

  const stderrDecoder = new StringDecoder("utf8");
  child.stderr.on("data", (chunk) => {
    const txt = stderrDecoder.write(chunk);
    if (/fatal|uncaught|exception/i.test(txt)) {
      entry.status = "ERROR";
      entry.terminalStatus = "ERROR";
      broadcast(tenantId, "status", { status: "ERROR", error: txt.slice(0, 500) });
      syncInstance(tenantId, entry.status, entry.pairingCode);
    }
  });

  child.on("exit", () => {
    if (workers.get(tenantId)?.child === child) {
      const finalStatus = entry.terminalStatus || "STOPPED";
      entry.status = finalStatus;
      broadcast(tenantId, "status", { status: finalStatus });
      syncInstance(tenantId, finalStatus, entry.pairingCode);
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
  const requestTimeoutMs = 15000;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(`${webUrl}/api/internal/instances/active`, {
        headers: { "x-internal-secret": SECRET },
        signal: AbortSignal.timeout(requestTimeoutMs),
      });

      // Kesalahan autentikasi tidak akan berubah menjadi benar setelah retry.
      if (res.status === 401 || res.status === 403) {
        const err = new Error(
          `Web menolak autentikasi (HTTP ${res.status}). Periksa ORCHESTRATOR_SECRET.`
        );
        err.retryable = false;
        throw err;
      }

      if (!res.ok) {
        const err = new Error(`web responded ${res.status}`);
        err.retryable =
          res.status === 408 ||
          res.status === 429 ||
          res.status >= 500;
        throw err;
      }

      const data = await res.json();

      // Restore worker default (SEWA_BOT) jika ada rental aktif.
      if (data.hasActiveSewaBot && data.ownerPhone && !workers.has("default")) {
        console.log(
          `[orchestrator] restore SEWA_BOT worker (default) untuk nomor ${data.ownerPhone}`
        );
        workers.set(
          "default",
          spawnTenantWorker("default", data.ownerPhone, 0, true, {})
        );
      }

      // Restore setiap JADIBOT aktif yang authDir-nya memiliki creds.json.
      for (const inst of data.jadibot || []) {
        if (!inst.id || workers.has(inst.id)) continue;

        const authDir = path.join(ROOT_DIR, "data", "tenants", inst.id, "auth");
        const credsPath = path.join(authDir, "creds.json");

        let credsExist = false;
        try {
          credsExist = fs.existsSync(credsPath);
        } catch {
          credsExist = false;
        }

        if (!credsExist) continue;

        const expiredAtMs = inst.expiredAt
          ? new Date(inst.expiredAt).getTime()
          : 0;

        if (expiredAtMs > 0 && Date.now() > expiredAtMs) continue;

        console.log(
          `[orchestrator] restore JADIBOT worker ${inst.id} (${inst.phoneNumber})`
        );

        workers.set(
          inst.id,
          spawnTenantWorker(
            inst.id,
            inst.phoneNumber || "",
            expiredAtMs,
            false,
            {}
          )
        );
      }

      console.log(
        `[orchestrator] restoreActiveSessions selesai (percobaan ${attempt})`
      );
      return;

    } catch (err) {
      if (err?.retryable === false) {
        console.error(
          `[orchestrator] restoreActiveSessions dihentikan: ${err.message}`
        );
        return;
      }

      console.warn(
        `[orchestrator] restoreActiveSessions gagal (percobaan ${attempt}/${maxAttempts}):`,
        err?.message || err
      );

      // Jangan tidur setelah percobaan terakhir.
      if (attempt < maxAttempts) {
        const backoffMs = Math.min(1000 * attempt, 10000);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
      }
    }
  }

  console.error(
    `[orchestrator] restoreActiveSessions gagal setelah ${maxAttempts} percobaan. Worker belum dipulihkan.`
  );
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

  if (!isValidSecret(req.headers["x-internal-secret"])) {
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Unauthorized" }));
    return;
  }

  if (req.method === "GET" && url.pathname === "/slots") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      active: workers.size,
      max: MAX_SLOTS,
      available: Math.max(0, MAX_SLOTS - [...workers.keys()].filter((k) => k !== "default").length),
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
