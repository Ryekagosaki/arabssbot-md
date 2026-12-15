import { spawn, execSync } from "node:child_process";
import { detectPlatformInfo, hasBin } from "../src/lib/platform.js";

const info = detectPlatformInfo();
if (info.isTermux && hasBin("termux-wake-lock")) {
  try { execSync("termux-wake-lock", { stdio: "ignore" }); } catch {}
}

console.log(`⚡ ArabssBot MD Supervisor aktif di ${info.osName}...`);
execSync("node scripts/bootstrap.mjs", { stdio: "inherit" });

let activeChild = null;
let stopping = false;

function startChild() {
  if (stopping) return;
  activeChild = spawn(process.execPath, ["--expose-gc", "src/index.js"], { stdio: "inherit" });
  activeChild.on("exit", (code) => {
    activeChild = null;
    if (!stopping && code === 0) {
      console.log("🔄 Bot restart otomatis dalam 2 detik...");
      setTimeout(startChild, 2000);
    } else {
      console.log(`🛑 Bot berhenti bersih (exit code: ${code ?? 0}).`);
      process.exit(code ?? 0);
    }
  });
}

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    stopping = true;
    if (activeChild) activeChild.kill(sig);
    else process.exit(0);
  });
}

startChild();
