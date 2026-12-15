import crypto from "node:crypto";
import fs from "node:fs";

const manPath = "data/release-manifest.json";
if (!fs.existsSync(manPath)) {
  console.error("❌ Manifest belum ada. Jalankan: npm run manifest");
  process.exit(1);
}
const man = JSON.parse(fs.readFileSync(manPath, "utf8"));
let mismatch = 0;
for (const [file, expected] of Object.entries(man.checksums || {})) {
  if (!fs.existsSync(file)) {
    console.error(`❌ Hilang: ${file}`);
    mismatch++;
    continue;
  }
  const actual = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  if (actual !== expected) {
    console.error(`⚠️ Berubah: ${file}`);
    mismatch++;
  }
}
if (mismatch > 0) process.exit(1);
console.log(`✅ INTEGRITY VERIFIED: ${Object.keys(man.checksums || {}).length} file cocok 100% SHA-256!`);
