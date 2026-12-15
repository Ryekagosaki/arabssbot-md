import fs from "node:fs";
import path from "node:path";

const day = new Date().toISOString().slice(0, 10);
const logFile = path.resolve("data/logs", `bot-${day}.log`);
if (!fs.existsSync(logFile)) {
  console.log(`ℹ️ Belum ada log untuk hari ini (${logFile}).`);
  process.exit(0);
}
const lines = fs.readFileSync(logFile, "utf8").trim().split("\n");
console.log(`=== LOG HARI INI (${day}) • ${lines.length} baris ===\n`);
console.log(lines.slice(-40).join("\n"));
