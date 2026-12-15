import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const targetDir = fs.existsSync("/sdcard/Download")
  ? "/sdcard/Download"
  : path.join(os.homedir(), "Downloads");
fs.mkdirSync(targetDir, { recursive: true });

const bundle = {
  createdAt: new Date().toISOString(),
  platform: process.platform,
  files: {}
};

for (const f of ["data/bot-settings.json", "data/group-state.json", "package.json"]) {
  if (fs.existsSync(f)) bundle.files[f] = fs.readFileSync(f, "utf8");
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 16);
const outPath = path.join(targetDir, `arabsBot-portable-${stamp}.json`);
fs.writeFileSync(outPath, JSON.stringify(bundle, null, 2));
console.log(`✅ Portable backup tersimpan di: ${outPath}`);
