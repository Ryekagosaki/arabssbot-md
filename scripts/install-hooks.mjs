import fs from "node:fs";
import path from "node:path";

if (!fs.existsSync(".git")) {
  console.log("ℹ️ Folder .git belum ada (jalankan 'git init' dulu jika ingin memakai pre-commit hook).");
  process.exit(0);
}

const hooksDir = path.join(".git", "hooks");
fs.mkdirSync(hooksDir, { recursive: true });
const hookPath = path.join(hooksDir, "pre-commit");
fs.writeFileSync(hookPath, "#!/bin/sh\nnpm run check && npm test\n");
fs.chmodSync(hookPath, 0o755);
console.log(`✅ Git pre-commit hook terpasang di: ${hookPath}`);
