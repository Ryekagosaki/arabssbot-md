import fs from "node:fs";

const requiredFiles = [
  "src/index.js",
  "src/commands/registry.js",
  "src/lib/bot-config.js",
  "src/lib/atomic-fs.js",
  "src/lib/task-queue.js",
  "src/lib/http-retry.js",
  "src/lib/prod-logger.js",
  "src/lib/prod-metrics.js",
  "src/lib/typo-suggest.js",
  "src/lib/command-acl.js",
  "src/lib/mem-guard.js",
  "src/lib/owner-alert.js",
  "src/lib/platform.js",
  "scripts/bootstrap.mjs",
  "scripts/run-loop.mjs",
  "src/lib/smart-cache.js",
  "src/lib/smart-chat.js",
  "src/lib/anti-raid.js",
  "src/lib/reconnect-guard.js",
  "src/lib/graceful-errors.js",
  "src/lib/url-guard.js",
  "src/lib/smart-media.js",
  "src/lib/anti-delete.js",
  "src/lib/sanitize.js",
  "src/lib/auto-scheduler.js",
  "src/lib/link-whitelist.js",
  "src/lib/media-guard.js",
  "src/lib/health-server.js",
  ".env.example",
  "README.md",
  "start.sh",
  "ecosystem.config.cjs",
  ".gitignore",
  "Dockerfile",
  ".dockerignore",
  "docker-compose.yml",
  "deploy/arabssbot.service",
  "start.bat",
  ".github/workflows/ci.yml"
];

let missing = 0;
for (const f of requiredFiles) {
  if (!fs.existsSync(f)) {
    console.error(`❌ File produksi hilang: ${f}`);
    missing++;
  }
}

const gi = fs.existsSync(".gitignore") ? fs.readFileSync(".gitignore", "utf8") : "";
for (const rule of ["data/bot-settings.json", "data/group-state.json", "data/logs/", "data/backups/"]) {
  if (!gi.includes(rule)) console.warn(`⚠️ .gitignore belum memuat: ${rule}`);
}

if (missing > 0) process.exit(1);
console.log(`✅ PRE-FLIGHT PASS: ${requiredFiles.length}/${requiredFiles.length} file produksi lengkap!`);

const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
if (pkg.type !== "module") {
  console.error('❌ package.json harus memiliki "type": "module"');
  process.exit(1);
}
