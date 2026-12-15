import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (ent.name.endsWith(".js") || ent.name.endsWith(".mjs") || ent.name.endsWith(".sh")) out.push(p);
  }
  return out.sort();
}

const files = [...walk("src"), ...walk("scripts")];
const manifest = {
  generatedAt: new Date().toISOString(),
  totalFiles: files.length,
  checksums: {}
};

for (const f of files) {
  manifest.checksums[f] = crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
}

fs.mkdirSync("data", { recursive: true });
fs.writeFileSync("data/release-manifest.json", JSON.stringify(manifest, null, 2));
console.log(`✅ Release Manifest SHA-256 tersimpan (${files.length} file).`);
