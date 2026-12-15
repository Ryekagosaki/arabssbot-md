import fs from "node:fs";
import path from "node:path";

const LOG_DIR = path.resolve("data/logs");
let lastPruneDay = "";

function getLogFile() {
  const day = new Date().toISOString().slice(0, 10);
  if (lastPruneDay !== day) {
    lastPruneDay = day;
    try {
      fs.mkdirSync(LOG_DIR, { recursive: true });
      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      for (const f of fs.readdirSync(LOG_DIR)) {
        if (!f.endsWith(".log")) continue;
        const p = path.join(LOG_DIR, f);
        if (fs.statSync(p).mtimeMs < cutoff) fs.rmSync(p, { force: true });
      }
    } catch {}
  }
  return path.join(LOG_DIR, `bot-${day}.log`);
}

function redactSecrets(text) {
  return String(text)
    .replace(/\b(sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,}|gsk_[A-Za-z0-9_-]{12,})\b/g, "[REDACTED_KEY]")
    .replace(/(Bearer\s+)[A-Za-z0-9._-]{10,}/gi, "$1[REDACTED]");
}

export function logProd(level, scope, message) {
  try {
    const ts = new Date().toISOString();
    const safe = redactSecrets(message).replace(/\r?\n/g, " | ");
    const line = `[${ts}] [${level}] [${scope}] ${safe}\n`;
    fs.appendFileSync(getLogFile(), line);
  } catch {}
}
