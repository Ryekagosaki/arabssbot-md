import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.ORCHESTRATOR_PORT || 4000);
const SECRET = process.env.INTERNAL_API_SECRET || process.env.ORCHESTRATOR_SECRET;
if (!SECRET) {
  throw new Error('INTERNAL_API_SECRET atau ORCHESTRATOR_SECRET wajib di-set di environment. Tidak ada fallback default untuk keamanan.');
}
const MAX_SLOTS = Number(process.env.MAX_JADIBOT_SLOTS || 20);
const ROOT_DIR = process.env.PROJECT_ROOT
  ? path.resolve(process.env.PROJECT_ROOT)
  : path.resolve(__dirname, "../..");
const TENANT_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;

const workers = new Map();

function broadcast(tenantId, event, data) {
  const w = workers.get(tenantId);
  if (!w) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of w.listeners) {
    try { res.write(payload); } catch {}
  }
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (c) => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on("end", () => {
      try { resolve(JSON.parse(raw || "{}")); } catch { resolve({}); }
    });
  });
}

setInterval(() => {
  const now = Date.now();
  for (const [tid, w] of workers.entries()) {
    if (w.expiredAtMs > 0 && now > w.expiredAtMs) {
      w.status = "EXPIRED";
      broadcast(tid, "status", { status: "EXPIRED" });
      try { w.child?.kill("SIGTERM"); } catch {}
      workers.delete(tid);
    }
  }
}, 60 * 1000).unref();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);

  if (url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, active: workers.size, max: MAX_SLOTS, rootDir: ROOT_DIR }));
    return;
  }

  const providedSecret = req.headers["x-internal-secret"] || req.headers["x-orchestrator-secret"];
  if (providedSecret !== SECRET) {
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
    const tenantId = String(body.tenantId || body.instanceId || "").trim();
    const phoneNumber = String(body.phoneNumber || body.phone || "").replace(/[^0-9]/g, "");
    const expiredAtMs = Number(body.expiredAtMs || 0);
    const botName = String(body.botName || "ArabsBot MD").trim().slice(0, 40);
    const botPrefix = String(body.prefix || ".").trim().slice(0, 3) || ".";

    if (!tenantId || !phoneNumber) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "tenantId dan phoneNumber wajib diisi" }));
      return;
    }

    if (!TENANT_ID_RE.test(tenantId)) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Format tenantId tidak valid" }));
      return;
    }

    if (expiredAtMs > 0 && Date.now() > expiredAtMs) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Masa aktif langganan/trial sudah habis" }));
      return;
    }

    if (!workers.has(tenantId) && workers.size >= MAX_SLOTS) {
      res.writeHead(429, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: `Slot penuh (${workers.size}/${MAX_SLOTS} Jadibot aktif)` }));
      return;
    }

    if (workers.has(tenantId)) {
      try { workers.get(tenantId).child?.kill("SIGTERM"); } catch {}
    }

    const authDir = path.join(ROOT_DIR, "data", "tenants", tenantId, "auth");
    fs.mkdirSync(authDir, { recursive: true });

    const entry = {
      child: null,
      status: "PAIRING",
      phoneNumber,
      pairingCode: null,
      expiredAtMs,
      listeners: workers.get(tenantId)?.listeners || new Set()
    };

    const child = spawn(process.execPath, ["--expose-gc", "src/index.js"], {
      cwd: ROOT_DIR,
      env: {
        ...process.env,
        TENANT_ID: tenantId,
        PAIRING_PHONE: phoneNumber,
        BOT_NAME: botName,
        BOT_PREFIX: botPrefix,
        AUTH_DIR: authDir,
        SUB_EXPIRED_AT_MS: String(expiredAtMs)
      },
      stdio: ["ignore", "pipe", "pipe"]
    });

    entry.child = child;
    workers.set(tenantId, entry);

    child.stdout.on("data", (chunk) => {
      const txt = chunk.toString();
      const firstLine = txt.split(/\r?\n/).find((l) => l.trim());
      if (firstLine) {
        broadcast(tenantId, "log", { line: firstLine.trim().slice(0, 240) });
      }
      const codeMatch = txt.match(/([A-Z0-9]{4}-[A-Z0-9]{4})/);
      if (codeMatch) {
        entry.pairingCode = codeMatch[1];
        broadcast(tenantId, "pairing", { pairingCode: entry.pairingCode });
      }
      if (/connected|terhubung|open/i.test(txt)) {
        entry.status = "CONNECTED";
        broadcast(tenantId, "status", { status: "CONNECTED" });
      }
    });

    child.stderr.on("data", (chunk) => {
      const txt = chunk.toString().trim();
      if (txt) {
        broadcast(tenantId, "log", { line: `[stderr] ${txt.slice(0, 200)}` });
      }
    });

    child.on("exit", () => {
      if (workers.get(tenantId)?.child === child) {
        entry.status = "STOPPED";
        broadcast(tenantId, "status", { status: "STOPPED" });
        workers.delete(tenantId);
      }
    });

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, tenantId, status: entry.status }));
    return;
  }

  const stopMatch = url.pathname.match(/^\/instances\/([^/]+)\/stop$/);
  if (req.method === "POST" && stopMatch) {
    const tid = stopMatch[1];
    if (!TENANT_ID_RE.test(tid)) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Format tenantId tidak valid" }));
      return;
    }
    const w = workers.get(tid);
    if (w) {
      try { w.child?.kill("SIGTERM"); } catch {}
      broadcast(tid, "status", { status: "STOPPED" });
      workers.delete(tid);
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, tenantId: tid, status: "STOPPED" }));
    return;
  }

  const deleteMatch = url.pathname.match(/^\/instances\/([^/]+)$/);
  if (req.method === "DELETE" && deleteMatch) {
    const tid = deleteMatch[1];
    if (!TENANT_ID_RE.test(tid)) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Format tenantId tidak valid" }));
      return;
    }
    const w = workers.get(tid);
    if (w) {
      try { w.child?.kill("SIGTERM"); } catch {}
      broadcast(tid, "status", { status: "STOPPED" });
      workers.delete(tid);
    }
    const tenantDir = path.join(ROOT_DIR, "data", "tenants", tid);
    try {
      fs.rmSync(tenantDir, { recursive: true, force: true });
    } catch {}
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, tenantId: tid, deleted: true }));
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

function shutdown(signal) {
  console.log(`Orchestrator menerima ${signal}, menghentikan ${workers.size} worker...`);
  for (const [tid, w] of workers.entries()) {
    broadcast(tid, "status", { status: "STOPPED" });
    try { w.child?.kill("SIGTERM"); } catch {}
    workers.delete(tid);
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

if (process.argv[1] && process.argv[1].endsWith("server.js")) {
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Orchestrator aktif di port ${PORT} (Max Jadibot: ${MAX_SLOTS}, Root: ${ROOT_DIR})`);
  });
}
