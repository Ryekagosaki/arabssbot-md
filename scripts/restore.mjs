import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const targetDir = fs.existsSync("/sdcard/Download")
  ? "/sdcard/Download"
  : path.join(os.homedir(), "Downloads");

if (!fs.existsSync(targetDir)) {
  console.error(`❌ Folder backup tidak ditemukan: ${targetDir}`);
  process.exit(1);
}

const files = fs.readdirSync(targetDir)
  .filter((f) => f.startsWith("arabsBot-portable-") && f.endsWith(".json"))
  .sort()
  .reverse();

if (!files.length) {
  console.error(`❌ Tidak ada file arabsBot-portable-*.json di ${targetDir}`);
  process.exit(1);
}

const latest = path.join(targetDir, files[0]);
const bundle = JSON.parse(fs.readFileSync(latest, "utf8"));
for (const [relPath, content] of Object.entries(bundle.files || {})) {
  if (!relPath.startsWith("data/") && relPath !== "package.json") continue;
  fs.mkdirSync(path.dirname(relPath), { recursive: true });
  fs.writeFileSync(relPath, content);
}
console.log(`✅ Portable restore selesai dari: ${latest}`);
