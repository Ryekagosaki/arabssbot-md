import { startHealthServer } from "../src/lib/health-server.js";
import { assertMediaSize } from "../src/lib/media-guard.js";
import { hasBlockedLink } from "../src/lib/link-whitelist.js";
import { cleanText, chunkText } from "../src/lib/sanitize.js";
import { startAutoScheduler } from "../src/lib/auto-scheduler.js";
import { isSafePublicUrl } from "../src/lib/url-guard.js";
import { handleSmartMedia } from "../src/lib/smart-media.js";
import { handleAntiDelete } from "../src/lib/anti-delete.js";
import { nextReconnectDelayMs, resetReconnectBackoff } from "../src/lib/reconnect-guard.js";
import { formatFriendlyError } from "../src/lib/graceful-errors.js";
import { handleSmartChat } from "../src/lib/smart-chat.js";
import { checkGroupAntiRaid } from "../src/lib/anti-raid.js";
import { getCached, setCached } from "../src/lib/smart-cache.js";
import { notifyOwnerAlert } from "../src/lib/owner-alert.js";
import { parseWithDynamicPrefix } from "../src/lib/prefix-helper.js";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { loadBotConfig } from "../src/lib/bot-config.js";
import { writeJsonAtomic, readJsonWithRecovery } from "../src/lib/atomic-fs.js";
import { TaskQueue } from "../src/lib/task-queue.js";
import { recordCommand, getMetricsSnapshot } from "../src/lib/prod-metrics.js";
import { fetchWithRetry } from "../src/lib/http-retry.js";

console.log("🧪 Menjalankan Production Smoke Test ArabssBot MD...");

// 1. Test bot-config
const cfg = loadBotConfig();
assert.ok(cfg && typeof cfg.botName === "string", "botName harus string");
assert.ok(cfg.apiKeys && typeof cfg.apiKeys === "object", "apiKeys harus object");

// 2. Test atomic-fs write + recovery
const tmpFile = path.join(os.tmpdir(), `arabs-smoke-${process.pid}.json`);
writeJsonAtomic(tmpFile, { ok: true, count: 500 });
const recovered = readJsonWithRecovery(tmpFile);
assert.equal(recovered?.count, 500, "Atomic JSON write/read gagal");
fs.rmSync(tmpFile, { force: true });

// 3. Test TaskQueue concurrency limit
const q = new TaskQueue(2, 5);
let activePeak = 0;
let cur = 0;
await Promise.all([1, 2, 3, 4].map(() => q.run(async () => {
  cur++;
  activePeak = Math.max(activePeak, cur);
  await new Promise((r) => setTimeout(r, 20));
  cur--;
})));
assert.ok(activePeak <= 2, `Concurrency melebihi batas: ${activePeak}`);

// 4. Test telemetry metrics
recordCommand("smoke_test");
const snap = getMetricsSnapshot();
assert.ok(snap.totalCommands >= 1, "Metrics tidak mencatat command");

// 5. Test export function check
const parsed = parseWithDynamicPrefix("!ping tes", ".,!,/");
assert.equal(parsed?.cmd, "ping");
assert.equal(parsed?.text, "tes");
assert.equal(typeof notifyOwnerAlert, "function");
setCached("smoke_k", 123, 5000);
assert.equal(getCached("smoke_k"), 123);
assert.equal(typeof handleSmartChat, "function");
assert.equal(typeof checkGroupAntiRaid, "function");
resetReconnectBackoff();
assert.equal(nextReconnectDelayMs(), 2000);
assert.equal(nextReconnectDelayMs(), 4000);
assert.ok(formatFriendlyError(new Error("HTTP 429")).includes("limit"));
assert.equal(isSafePublicUrl("https://google.com"), true);
assert.equal(isSafePublicUrl("http://127.0.0.1"), false);
assert.equal(typeof handleSmartMedia, "function");
assert.equal(typeof handleAntiDelete, "function");
assert.equal(cleanText("a\u0000b"), "ab");
assert.equal(chunkText("123456", 4).length >= 1, true);
assert.equal(typeof startAutoScheduler, "function");
assert.equal(hasBlockedLink("https://youtu.be/abc"), false);
assert.equal(hasBlockedLink("https://chat.whatsapp.com/ABC"), true);
assert.ok(assertMediaSize(Buffer.alloc(1024), 1));
assert.equal(typeof startHealthServer, "function");
assert.equal(typeof fetchWithRetry, "function", "fetchWithRetry harus function");

// 6. Test import semua command modules
const modules = [
  "../src/commands/downloader.js",
  "../src/commands/tools50.js",
  "../src/commands/media50.js",
  "../src/commands/games50.js",
  "../src/commands/dev50.js",
  "../src/commands/group50.js",
  "../src/commands/ai50.js",
  "../src/commands/owner50.js",
  "../src/commands/music50.js",
  "../src/commands/search50.js"
];
for (const mod of modules) {
  await import(mod);
}

console.log(`✅ ALL PRODUCTION SMOKE TESTS PASSED! (${modules.length} modul & semua core engine valid)`);
