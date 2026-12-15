import fs from "node:fs";
import path from "node:path";
import { loadBotConfig, getApiKey } from "../src/lib/bot-config.js";

const cfg = loadBotConfig();
const mask = (v) => (v ? `${v.slice(0, 4)}••${v.slice(-3)}` : "kosong");

let groupCount = 0;
try {
  const gs = JSON.parse(fs.readFileSync(path.resolve("data/group-state.json"), "utf8"));
  groupCount = Object.keys(gs).length;
} catch {}

const bdir = path.resolve("data/backups");
const snapCount = fs.existsSync(bdir) ? fs.readdirSync(bdir).length : 0;

const day = new Date().toISOString().slice(0, 10);
const logFile = path.resolve("data/logs", `bot-${day}.log`);
let logLines = 0;
let logErrs = 0;
if (fs.existsSync(logFile)) {
  const lines = fs.readFileSync(logFile, "utf8").trim().split("\n").filter(Boolean);
  logLines = lines.length;
  logErrs = lines.filter((l) => l.includes("[ERROR]")).length;
}

console.log("╔══════════════════════════════════════════════╗");
console.log("║      ARABSSBOT MD • PRODUCTION STATUS        ║");
console.log("╚══════════════════════════════════════════════╝");
console.log(`• Bot Name   : ${cfg.botName}`);
console.log(`• Mode/Prefix: ${cfg.mode.toUpperCase()} | "${cfg.prefix}"`);
console.log(`• Maintenance: ${cfg.maintenance ? "ON" : "OFF"} | AntiCall: ${cfg.antiCall ? "ON" : "OFF"}`);
console.log(`• AI Provider: ${cfg.aiProvider} (${cfg.aiModel || "default"})`);
console.log(`• Keys       : GM:${mask(getApiKey("gemini"))} | OA:${mask(getApiKey("openai"))} | GQ:${mask(getApiKey("groq"))}`);
console.log(`• Saved Grps : ${groupCount} grup | Snapshots: ${snapCount} file`);
console.log(`• Today Logs : ${logLines} baris (${logErrs} error)`);
