import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const PORT = Number(process.env.ORCHESTRATOR_PORT || 4000);
const SECRET = process.env.INTERNAL_API_SECRET || process.env.ORCHESTRATOR_SECRET || "dev-internal-secret";
const MAX_SLOTS = Number(process.env.MAX_JADIBOT_SLOTS || 20);
const ROOT_DIR = path.resolve("../..");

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
      terminateChild(tid, w.child, "expired");
      workers.delete(tid);
    }
  }
}, 60 * 1000).unref();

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

    if (!tenantId || !phoneNumber) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "tenantId dan phoneNumber wajib diisi" }));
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
      terminateChild(tenantId, workers.get(tenantId).child, "restart");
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
        AUTH_DIR: authDir,
        SUB_EXPIRED_AT_MS: String(expiredAtMs)
      },
      stdio: ["ignore", "pipe", "pipe"]
    });

    entry.child = child;
    workers.set(tenantId, entry);

    child.stdout.on("data", (chunk) => {
      const txt = chunk.toString();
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
    const w = workers.get(tid);
    if (w) {
      terminateChild(tid, w.child, "stop");
      workers.delete(tid);
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, tenantId: tid, status: "STOPPED" }));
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
  });
}
