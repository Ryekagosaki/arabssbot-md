import { execSync } from "node:child_process";
import { detectPlatformInfo, hasBin } from "../src/lib/platform.js";

const info = detectPlatformInfo();
console.log(`🔄 Update dependensi untuk ${info.osName} [${info.pkgManager}]...`);

const run = (cmd) => {
  try { execSync(cmd, { stdio: "inherit" }); return true; } catch { return false; }
};

if (info.isTermux) {
  if (!run("pip3 install -U yt-dlp")) run("pkg upgrade -y python-yt-dlp");
} else if (info.id === "macos") {
  run("brew upgrade yt-dlp || brew install yt-dlp");
} else if (info.id === "windows") {
  run("winget upgrade --id yt-dlp.yt-dlp -e --silent || pip install -U yt-dlp");
} else if (hasBin("pip3")) {
  run("pip3 install -U yt-dlp");
} else if (hasBin("yt-dlp")) {
  run("yt-dlp -U");
}

run("npm run doctor");
