console.log("╔══════════════════════════════════════════════╗");
console.log("║       ARABSSBOT MD • PRODUCTION COMMANDS     ║");
console.log("╚══════════════════════════════════════════════╝");
const cmds = [
  ["npm run daemon", "Supervisor cross-platform 24/7 (Win/Mac/Linux/Termux)"],
  ["./start.sh", "Runner bash Termux 24/7 + wakelock"],
  ["npm run preflight", "Audit lengkap + test + status + doctor"],
  ["npm run benchmark", "Uji kecepatan modul, cache & disk"],
  ["npm run status", "Dashboard kondisi bot & API key"],
  ["npm run doctor", "Cek Node, ffmpeg, yt-dlp & JSON"],
  ["npm test", "Smoke test seluruh modul produksi"],
  ["npm run check", "Cek syntax & duplikat 500+ command"],
  ["npm run logs", "Lihat 40 baris log hari ini"],
  ["npm run log-summary", "Ringkasan INFO/WARN/ERROR semua log"],
  ["npm run install-hooks", "Pasang Git pre-commit CI hook"],
  ["npm run backup", "Backup ke /sdcard/Download"],
  ["npm run restore", "Restore dari backup terbaru"],
  ["npm run manifest", "Generate SHA-256 release manifest"],
  ["npm run verify", "Verifikasi integritas SHA-256 file"],
  ["npm run prune", "Bersihkan log lama & file temp"],
  ["npm run update-deps", "Update yt-dlp + cek doctor"],
  ["npm run setup-boot", "Pasang auto-start Termux:Boot"],
  ["npm run reset-session", "Reset login WA (config tetap aman)"]
];
for (const [k, v] of cmds) {
  console.log(`• ${k.padEnd(21)} : ${v}`);
}
