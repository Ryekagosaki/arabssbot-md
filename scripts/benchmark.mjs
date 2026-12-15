import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { suggestCommands } from "../src/lib/typo-suggest.js";
import { getCached, setCached } from "../src/lib/smart-cache.js";
import { writeJsonAtomic, readJsonWithRecovery } from "../src/lib/atomic-fs.js";

console.log("⚡ ARABSSBOT MD • PERFORMANCE BENCHMARK");

const t0 = performance.now();
const { MENU_CATEGORIES } = await import("../src/commands/registry.js");
const importMs = (performance.now() - t0).toFixed(1);

const t1 = performance.now();
for (let i = 0; i < 50; i++) suggestCommands("jadalsholat", MENU_CATEGORIES);
const typoMs = ((performance.now() - t1) / 50).toFixed(2);

const t2 = performance.now();
setCached("bench", { ok: true }, 10000);
for (let i = 0; i < 1000; i++) getCached("bench");
const cacheMs = (performance.now() - t2).toFixed(2);

const tmp = path.join(os.tmpdir(), `arabs-bench-${process.pid}.json`);
const t3 = performance.now();
writeJsonAtomic(tmp, { bench: true, ts: Date.now() });
readJsonWithRecovery(tmp);
const diskMs = (performance.now() - t3).toFixed(2);
fs.rmSync(tmp, { force: true });

console.log(`• Load 10 Modul (500+ CMD) : ${importMs} ms`);
console.log(`• Typo Suggest (avg/query)  : ${typoMs} ms`);
console.log(`• Smart Cache (1000 hits)   : ${cacheMs} ms`);
console.log(`• Atomic JSON Write + Read  : ${diskMs} ms`);
