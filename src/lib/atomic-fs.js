import fs from "node:fs";
import path from "node:path";

export function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, filePath);
}

export function createLocalSnapshot() {
  try {
    const dir = path.resolve("data/backups");
    fs.mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 16);
    for (const name of ["bot-settings.json", "group-state.json"]) {
      const src = path.resolve("data", name);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(dir, `${stamp}-${name}`));
      }
    }
    const files = fs.readdirSync(dir).sort();
    while (files.length > 10) {
      const oldest = files.shift();
      fs.rmSync(path.join(dir, oldest), { force: true });
    }
  } catch {}
}

export function readJsonWithRecovery(filePath) {
  const baseName = path.basename(filePath);
  if (fs.existsSync(filePath)) {
    try {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch {}
  }
  try {
    const bdir = path.resolve("data/backups");
    if (fs.existsSync(bdir)) {
      const candidates = fs.readdirSync(bdir)
        .filter((f) => f.endsWith("-" + baseName))
        .sort()
        .reverse();
      for (const c of candidates) {
        try {
          const parsed = JSON.parse(fs.readFileSync(path.join(bdir, c), "utf8"));
          writeJsonAtomic(filePath, parsed);
          return parsed;
        } catch {}
      }
    }
  } catch {}
  return null;
}
