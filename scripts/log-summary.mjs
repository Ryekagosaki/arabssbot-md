import fs from "node:fs";
import path from "node:path";

const logDir = path.resolve("data/logs");
if (!fs.existsSync(logDir)) {
  console.log("ℹ️ Belum ada log di data/logs.");
  process.exit(0);
}

const levels = { INFO: 0, WARN: 0, ERROR: 0 };
const scopes = new Map();

for (const f of fs.readdirSync(logDir).filter((x) => x.endsWith(".log"))) {
  const lines = fs.readFileSync(path.join(logDir, f), "utf8").split("\n").filter(Boolean);
  for (const line of lines) {
    const m = line.match(/\[(INFO|WARN|ERROR)\]\s+\[([^\]]+)\]/);
    if (m) {
      levels[m[1]] = (levels[m[1]] || 0) + 1;
      scopes.set(m[2], (scopes.get(m[2]] || 0) + 1);
    }
  }
}

console.log("=== RINGKASAN LOG PRODUKSI ===");
console.log(`• INFO: ${levels.INFO} | WARN: ${levels.WARN} | ERROR: ${levels.ERROR}`);
const top = [...scopes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
console.log("• Top Scope:", top.length ? top.map(([k, v]) => `${k}(${v})`).join(", ") : "-");
