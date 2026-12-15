import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let removed = 0;
const logDir = path.resolve("data/logs");
if (fs.existsSync(logDir)) {
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  for (const f of fs.readdirSync(logDir)) {
    const p = path.join(logDir, f);
    if (f.endsWith(".log") && fs.statSync(p).mtimeMs < cutoff) {
      fs.rmSync(p, { force: true });
      removed++;
    }
  }
}

const bdir = path.resolve("data/backups");
if (fs.existsSync(bdir)) {
  const files = fs.readdirSync(bdir).sort();
  while (files.length > 10) {
    fs.rmSync(path.join(bdir, files.shift()), { force: true });
    removed++;
  }
}

const tmp = os.tmpdir();
for (const f of fs.readdirSync(tmp)) {
  if (f.startsWith("arabs-") || f.startsWith("elaina-") || f.startsWith("code2vid")) {
    fs.rmSync(path.join(tmp, f), { recursive: true, force: true });
    removed++;
  }
}

console.log(`🧹 Prune selesai: ${removed} item lama/temp dibersihkan.`);
