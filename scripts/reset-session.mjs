import fs from "node:fs";

console.log("⚠️ Membersihkan folder sesi login WhatsApp lama (config & API key tetap aman)...");
let removed = 0;
for (const entry of fs.readdirSync(".")) {
  if (entry.startsWith("auth_info") || entry.startsWith("session") || entry === ".wwebjs_auth") {
    fs.rmSync(entry, { recursive: true, force: true });
    removed++;
  }
}
console.log(`✅ Sesi dibersihkan (${removed} folder dihapus). Jalankan "npm start" untuk pairing ulang.`);
