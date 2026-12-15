import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (ent.name.endsWith(".js") || ent.name.endsWith(".mjs")) out.push(p);
  }
  return out;
}

const files = walk("src");
let failed = 0;
for (const f of files) {
  try {
    execFileSync(process.execPath, ["--check", f], { stdio: "pipe" });
    console.log(`✅ OK: ${f}`);
  } catch (e) {
    failed++;
    console.error(`❌ SYNTAX ERROR: ${f}\n${e.stderr?.toString() || e.message}`);
  }
}

const seen = new Map();
const dupes = [];
let totalCmds = 0;

for (const f of files.filter((x) => x.includes("commands"))) {
  const txt = fs.readFileSync(f, "utf8");
  const matches = [...txt.matchAll(/export const ([A-Z0-9_]+COMMANDS)\s*=\s*\[([\s\S]*?)\];/g)];
  for (const m of matches) {
    const items = [...m[2].matchAll(/"([a-z0-9_]+)"/gi)].map((x) => x[1].toLowerCase());
    totalCmds += items.length;
    for (const c of items) {
      if (seen.has(c)) dupes.push(`${c} (${seen.get(c)} vs ${path.basename(f)})`);
      else seen.set(c, path.basename(f));
    }
  }
}

console.log(`\n📊 Audit: ${files.length} file dicek | ${totalCmds} modular commands | ${dupes.length} duplikat`);
if (dupes.length) console.log("⚠️ Duplikat:", dupes.join(", "));
if (failed > 0) process.exit(1);
