import { detectPlatformInfo } from "../src/lib/platform.js";
import fs from "node:fs";
import os from "node:os";
import { execFileSync } from "node:child_process";

function checkBin(name, args = ["-version"]) {
  try {
    const out = execFileSync(name, args, { stdio: "pipe", timeout: 4000 }).toString().split("\n")[0].trim();
    return `✅ ${name}: ${out.slice(0, 65)}`;
  } catch {
    return `⚠️ ${name}: tidak ditemukan`;
  }
}

console.log("=== ARABSSBOT MD • PRODUCTION DOCTOR ===");
const __plat = detectPlatformInfo();
console.log(`📱 Platform: ${__plat.osName} [${__plat.pkgManager}]`);
console.log(`🖥️ Node.js : ${process.version} (${os.arch()})`);
console.log(`🧠 Free RAM: ${(os.freemem() / 1024 / 1024).toFixed(0)} MB / ${(os.totalmem() / 1024 / 1024).toFixed(0)} MB`);
console.log(checkBin("ffmpeg", ["-version"]));
console.log(checkBin("ffprobe", ["-version"]));
console.log(checkBin("yt-dlp", ["--version"]));

for (const f of ["data/bot-settings.json", "data/group-state.json"]) {
  if (!fs.existsSync(f)) {
    console.log(`ℹ️ ${f}: belum dibuat (otomatis dibuat saat ada perubahan)`);
  } else {
    try {
      JSON.parse(fs.readFileSync(f, "utf8"));
      console.log(`✅ ${f}: JSON valid`);
    } catch {
      console.log(`❌ ${f}: JSON korup!`);
      process.exitCode = 1;
    }
  }
}

if (fs.existsSync("data/release-manifest.json")) {
  try {
    const man = JSON.parse(fs.readFileSync("data/release-manifest.json", "utf8"));
    console.log(`🔒 Release Manifest: ${man.totalFiles || 0} file tercatat`);
  } catch {}
}
