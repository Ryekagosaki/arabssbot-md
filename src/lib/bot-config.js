import { writeJsonAtomic, readJsonWithRecovery } from "./atomic-fs.js";
import fs from "node:fs";
import path from "node:path";

const CONFIG_PATH = path.resolve("data/bot-settings.json");
const DEFAULT_CONFIG = {
  botName: "ArabssBot MD",
  ownerName: "Arabss",
  ownerNumbers: [],
  prefix: ".",
  mode: "public",
  autoRead: false,
  autoTyping: false,
  autoRecord: false,
  antiCall: false,
  channelInvite: "0029VbDwvUnAojZ1I2fsK41C",
  maintenance: false,
  maintenanceMsg: "⚠️ Bot sedang maintenance sebentar cuy!",
  aiProvider: "auto",
  aiModel: "",
  apiKeys: {
    openai: "",
    gemini: "",
    groq: "",
    openrouter: "",
    stability: "",
    custom: ""
  },
  envOverrides: {},
  bannedUsers: [],
  premiumUsers: []
};

export function loadBotConfig() {
  try {
    const raw = readJsonWithRecovery(CONFIG_PATH);
    if (!raw) return structuredClone(DEFAULT_CONFIG);
    return {
      ...structuredClone(DEFAULT_CONFIG),
      ...raw,
      apiKeys: { ...DEFAULT_CONFIG.apiKeys, ...(raw.apiKeys || {}) },
      envOverrides: { ...(raw.envOverrides || {}) }
    };
  } catch {
    return structuredClone(DEFAULT_CONFIG);
  }
}

export function saveBotConfig(next) {
  writeJsonAtomic(CONFIG_PATH, next);
  return next;
}

export function updateBotConfig(patch) {
  const cur = loadBotConfig();
  return saveBotConfig({ ...cur, ...patch });
}

export function getApiKey(provider) {
  const cfg = loadBotConfig();
  const p = String(provider || "").toLowerCase();
  if (cfg.apiKeys?.[p]) return cfg.apiKeys[p];
  const envMap = {
    openai: process.env.OPENAI_API_KEY,
    gemini: process.env.GEMINI_API_KEY,
    groq: process.env.GROQ_API_KEY,
    openrouter: process.env.OPENROUTER_API_KEY,
    stability: process.env.STABILITY_API_KEY
  };
  return envMap[p] || "";
}

export function hydrateEnvFromConfig() {
  const c = loadBotConfig();
  for (const [k, v] of Object.entries(c.apiKeys || {})) {
    if (v && !process.env[`${k.toUpperCase()}_API_KEY`]) {
      process.env[`${k.toUpperCase()}_API_KEY`] = v;
    }
  }
  for (const [k, v] of Object.entries(c.envOverrides || {})) {
    if (v && !process.env[k]) process.env[k] = v;
  }
}
