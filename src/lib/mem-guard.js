import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export function checkMemoryAndClean(maxAgeMs = 30 * 60 * 1000) {
  const rssMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
  let cleaned = 0;
  try {
    const tmp = os.tmpdir();
    const cutoff = Date.now() - maxAgeMs;
    for (const f of fs.readdirSync(tmp)) {
      if (f.startsWith("arabs-") || f.startsWith("elaina-") || f.startsWith("code2vid")) {
        const p = path.join(tmp, f);
        if (fs.statSync(p).mtimeMs < cutoff) {
          fs.rmSync(p, { recursive: true, force: true });
          cleaned++;
        }
      }
    }
  } catch {}
  if (rssMb > 320 && typeof global.gc === "function") {
    try { global.gc(); } catch {}
  }
  return { rssMb, cleaned };
}
