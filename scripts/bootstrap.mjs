import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { detectPlatformInfo, hasBin } from "../src/lib/platform.js";

const dryRun = process.argv.includes("--dry-run");
const info = detectPlatformInfo();

console.log(`🔍 Platform terdeteksi: ${info.osName} | Package Manager: ${info.pkgManager}`);

function runCmd(cmd) {
  console.log(`⚙️ Menjalankan: ${cmd}`);
  if (dryRun) return true;
  try {
    execSync(cmd, { stdio: "inherit" });
    return true;
  } catch (e) {
    console.warn(`⚠️ Gagal menjalankan "${cmd}": ${e.message}`);
    return false;
  }
}

// 1. Cek & auto-install dependensi npm jika node_modules belum lengkap
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const deps = Object.keys(pkg.dependencies || {});
const missingNpm = !fs.existsSync("node_modules") || deps.some((d) => !fs.existsSync(path.join("node_modules", d)));
if (missingNpm) {
  console.log("📦 Dependensi npm belum lengkap, meng-install otomatis...");
  runCmd("npm install");
}

// 2. Cek & auto-install ffmpeg / ffprobe
if (!hasBin("ffmpeg") || !hasBin("ffprobe")) {
  console.log("🎬 ffmpeg/ffprobe belum terpasang, meng-install otomatis...");
  if (info.updateCmd) runCmd(info.updateCmd);
  if (info.id === "windows") {
    runCmd(info.pkgManager === "winget" ? "winget install -e --silent Gyan.FFmpeg" : "choco install -y ffmpeg");
  } else if (info.id === "gentoo") {
    runCmd(`${info.installPrefix} media-video/ffmpeg`);
  } else if (info.installPrefix) {
    runCmd(`${info.installPrefix} ffmpeg`);
  }
}

// 3. Cek & auto-install yt-dlp
if (!hasBin("yt-dlp")) {
  console.log("📥 yt-dlp belum terpasang, meng-install otomatis...");
  if (info.isTermux) {
    if (!runCmd("pkg install -y python-yt-dlp")) {
      if (hasBin("pip3")) runCmd("pip3 install -U yt-dlp");
      else if (hasBin("pip")) runCmd("pip install -U yt-dlp");
    }
  } else if (info.id === "windows") {
    runCmd(info.pkgManager === "winget" ? "winget install -e --silent yt-dlp.yt-dlp" : "choco install -y yt-dlp");
  } else if (info.id === "macos") {
    runCmd("brew install yt-dlp");
  } else if (hasBin("pip3")) {
    runCmd("pip3 install -U yt-dlp");
  } else if (info.installPrefix) {
    runCmd(`${info.installPrefix} yt-dlp`);
  }
}

console.log("✅ Bootstrap selesai! Semua kebutuhan sistem siap.");
