import crypto from "node:crypto";
import vm from "node:vm";

export const DEV50_MENU_ITEMS = [
  { cmd: ".httpcode <kode>", desc: "Arti kode status HTTP (200, 403, 502, dll)" },
  { cmd: ".port <angka>", desc: "Info port TCP/UDP standar (22, 80, 3306, dll)" },
  { cmd: ".headers <url>", desc: "Cek HTTP response headers dari URL" },
  { cmd: ".pingweb <url>", desc: "Ukur kecepatan respon HTTP server (ms)" },
  { cmd: ".mime <ext>", desc: "Cek MIME Type dari ekstensi file" },
  { cmd: ".useragent", desc: "Daftar User-Agent Desktop & Mobile terbaru" },
  { cmd: ".urlparse <url>", desc: "Pecah komponen & query parameter URL" },
  { cmd: ".cidr <ip/prefix>", desc: "Hitung subnet mask, broadcast & jumlah host" },
  { cmd: ".macgen", desc: "Generate MAC Address acak" },
  { cmd: ".ipv6gen", desc: "Generate alamat IPv6 acak" },
  { cmd: ".githelp", desc: "Cheat sheet perintah Git penting" },
  { cmd: ".dockerhelp", desc: "Cheat sheet Docker & Compose" },
  { cmd: ".linuxhelp", desc: "Cheat sheet perintah Linux / Termux" },
  { cmd: ".pm2help", desc: "Cheat sheet PM2 untuk Node.js" },
  { cmd: ".sqlhelp", desc: "Cheat sheet query SQL" },
  { cmd: ".regexhelp", desc: "Cheat sheet pola RegEx" },
  { cmd: ".cron <ekspresi>", desc: "Penjelasan jadwal Cron (5 bagian)" },
  { cmd: ".gitignore <node|python>", desc: "Template .gitignore siap pakai" },
  { cmd: ".pkgjson [nama]", desc: "Template package.json ESM modern" },
  { cmd: ".dockerfile [node|py]", desc: "Template Dockerfile production" },
  { cmd: ".readme [nama]", desc: "Template README.md project" },
  { cmd: ".envtpl", desc: "Template .env.example standar" },
  { cmd: ".csv2json <csv>", desc: "Konversi teks CSV ke JSON" },
  { cmd: ".json2csv <json>", desc: "Konversi JSON array ke CSV" },
  { cmd: ".json2ts <json>", desc: "Generate TypeScript interface dari JSON" },
  { cmd: ".env2json <env>", desc: "Konversi isi .env ke JSON" },
  { cmd: ".json2env <json>", desc: "Konversi JSON object ke format .env" },
  { cmd: ".htmlenc <teks>", desc: "Escape karakter HTML (< > & \")" },
  { cmd: ".htmldec <teks>", desc: "Unescape entitas HTML" },
  { cmd: ".jsmin <kode>", desc: "Minify kode JavaScript sederhana" },
  { cmd: ".sqlfmt <query>", desc: "Rapikan format query SQL" },
  { cmd: ".xmlfmt <xml>", desc: "Rapikan indentasi XML/HTML" },
  { cmd: ".b64url <teks>", desc: "Encode Base64URL (standar JWT/OAuth)" },
  { cmd: ".ascii <teks>", desc: "Konversi teks ke kode ASCII desimal" },
  { cmd: ".fromascii <angka...>", desc: "Konversi kode ASCII ke teks" },
  { cmd: ".utf8bytes <teks>", desc: "Hitung panjang byte UTF-8 & hex" },
  { cmd: ".hmac <secret> | <msg>", desc: "Generate HMAC-SHA256 signature" },
  { cmd: ".token [byte]", desc: "Generate API Key / Secret Token aman" },
  { cmd: ".bcryptinfo <hash>", desc: "Analisis struktur hash bcrypt" },
  { cmd: ".epoch [ts]", desc: "Konversi Unix Timestamp ↔ Tanggal WIB" },
  { cmd: ".evaljs <kode>", desc: "Eksekusi ekspresi JS aman di sandbox VM" },
  { cmd: ".ts2js <kode>", desc: "Hapus tipe sederhana TypeScript → JS" },
  { cmd: ".cssvar <nama> <val>", desc: "Snippet CSS variables + dark mode" },
  { cmd: ".tailwind <class>", desc: "Info utility class Tailwind CSS" },
  { cmd: ".nanoid [panjang]", desc: "Generate NanoID URL-safe acak" },
  { cmd: ".hashfile <teks>", desc: "Generate MD5, SHA1, SHA256, SHA512 sekaligus" },
  { cmd: ".semver <v1> <v2>", desc: "Bandingkan 2 versi SemVer" },
  { cmd: ".loremjson [jumlah]", desc: "Generate dummy JSON array untuk test API" },
  { cmd: ".colorpalette [hex]", desc: "Generate 5 warna palet harmonis" },
  { cmd: ".svgicon <circle|star|check>", desc: "Generate kode SVG icon siap pakai" },
];

const HTTP_CODES = {
  200: "OK — Request berhasil diproses.",
  201: "Created — Resource baru berhasil dibuat.",
  204: "No Content — Berhasil, tanpa body response.",
  301: "Moved Permanently — Redirect permanen ke URL baru.",
  302: "Found — Redirect sementara.",
  400: "Bad Request — Sintaks atau parameter request salah.",
  401: "Unauthorized — Belum login / butuh token autentikasi.",
  403: "Forbidden — Akses ditolak oleh server.",
  404: "Not Found — Endpoint atau file tidak ditemukan.",
  405: "Method Not Allowed — Metode HTTP (GET/POST) tidak didukung.",
  408: "Request Timeout — Koneksi habis waktu.",
  429: "Too Many Requests — Terkena rate limit.",
  500: "Internal Server Error — Terjadi error di sisi server.",
  502: "Bad Gateway — Server proxy/gateway menerima respon invalid.",
  503: "Service Unavailable — Server sedang sibuk atau maintenance.",
  504: "Gateway Timeout — Upstream server tidak merespon tepat waktu.",
};

const PORTS = {
  21: "FTP (File Transfer Protocol)", 22: "SSH (Secure Shell)", 25: "SMTP (Email)",
  53: "DNS (Domain Name System)", 80: "HTTP (Web)", 443: "HTTPS (Web TLS)",
  3000: "Node.js / Next.js / React Dev Server", 3306: "MySQL / MariaDB",
  5432: "PostgreSQL", 6379: "Redis", 8080: "HTTP Alt / Proxy", 27017: "MongoDB",
};

const MIMES = {
  json: "application/json", html: "text/html", css: "text/css", js: "application/javascript",
  png: "image/png", jpg: "image/jpeg", webp: "image/webp", svg: "image/svg+xml",
  mp4: "video/mp4", mp3: "audio/mpeg", pdf: "application/pdf", zip: "application/zip", wasm: "application/wasm",
};

export async function handleDev50Command({ cmd, text, args, rawBody, reply, config }) {
  const need = (ex) => { if (!text) { reply(`💻 Contoh: *${config.prefix}${cmd} ${ex}*`); return false; } return true; };

  if (cmd === "httpcode") {
    const c = parseInt(text, 10);
    await reply(HTTP_CODES[c] ? `🌐 *HTTP ${c}:* ${HTTP_CODES[c]}` : `🌐 Masukkan kode HTTP umum (misal: 200, 301, 403, 404, 429, 500, 502).`);
    return true;
  }
  if (cmd === "port") {
    const p = parseInt(text, 10);
    await reply(PORTS[p] ? `🔌 *Port ${p}:* ${PORTS[p]}` : `🔌 Port ${p || "?"} tidak ada di daftar port standar.`);
    return true;
  }
  if (cmd === "headers") {
    if (!need("https://example.com")) return true;
    const r = await fetch(text, { method: "HEAD" });
    const list = [...r.headers.entries()].slice(0, 15).map(([k, v]) => `• *${k}:* \`${v}\``).join("\n");
    await reply(`📡 *HTTP Headers (${r.status}):*\n${list}`);
    return true;
  }
  if (cmd === "pingweb") {
    if (!need("https://google.com")) return true;
    const t0 = Date.now();
    const r = await fetch(text, { method: "HEAD" });
    await reply(`⚡ *Ping ${text}*\n• Status: *${r.status}*\n• Latency: *${Date.now() - t0} ms*`);
    return true;
  }
  if (cmd === "mime") {
    const ext = text.replace(/^\./, "").toLowerCase();
    await reply(MIMES[ext] ? `📄 *.${ext}* → \`${MIMES[ext]}\`` : `📄 Contoh: *${config.prefix}mime json* (json/html/mp4/webp/pdf/wasm)`);
    return true;
  }
  if (cmd === "useragent") {
    await reply(`🕵️ *User-Agent Terbaru:*\n• *Chrome Win:* \`Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36\`\n• *Android:* \`Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36\``);
    return true;
  }
  if (cmd === "urlparse") {
    if (!need("https://api.example.com:8080/v1/users?page=2")) return true;
    const u = new URL(text);
    const params = [...u.searchParams.entries()].map(([k, v]) => `${k}=${v}`).join(", ") || "-";
    await reply(`🔗 *URL Parser*\n• Protocol: \`${u.protocol}\`\n• Host: \`${u.hostname}\`\n• Port: \`${u.port || "default"}\`\n• Path: \`${u.pathname}\`\n• Query: \`${params}\``);
    return true;
  }
  if (cmd === "cidr") {
    const m = text.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/);
    if (!m) { await reply(`🌐 Contoh: *${config.prefix}cidr 192.168.1.0/24*`); return true; }
    const prefix = Math.max(0, Math.min(32, Number(m[5])));
    const ipInt = ((+m[1] << 24) | (+m[2] << 16) | (+m[3] << 8) | +m[4]) >>> 0;
    const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
    const net = (ipInt & mask) >>> 0;
    const bcast = (net | ~mask) >>> 0;
    const toIp = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
    const hosts = prefix >= 31 ? (prefix === 32 ? 1 : 2) : Math.pow(2, 32 - prefix) - 2;
    await reply(`🌐 *Subnet ${text}*\n• Mask: \`${toIp(mask)}\`\n• Network: \`${toIp(net)}\`\n• Broadcast: \`${toIp(bcast)}\`\n• Usable Hosts: *${hosts.toLocaleString("id-ID")}*`);
    return true;
  }
  if (cmd === "macgen") {
    const mac = Array.from({ length: 6 }, () => crypto.randomBytes(1).toString("hex").toUpperCase()).join(":");
    await reply(`🔌 *Random MAC:* \`${mac}\``);
    return true;
  }
  if (cmd === "ipv6gen") {
    const v6 = Array.from({ length: 8 }, () => crypto.randomBytes(2).toString("hex")).join(":");
    await reply(`🌐 *Random IPv6:* \`${v6}\``);
    return true;
  }

  if (cmd === "githelp") { await reply("📦 *Git Cheat Sheet*\n• `git init` — Inisialisasi repo\n• `git status` — Cek perubahan\n• `git add . && git commit -m \"msg\"`\n• `git push -u origin main`\n• `git pull --rebase`\n• `git checkout -b fitur-baru`"); return true; }
  if (cmd === "dockerhelp") { await reply("🐳 *Docker Cheat Sheet*\n• `docker build -t app .`\n• `docker run -d -p 3000:3000 app`\n• `docker ps -a` — List container\n• `docker logs -f <id>`\n• `docker compose up -d --build`"); return true; }
  if (cmd === "linuxhelp") { await reply("🐧 *Linux/Termux Cheat Sheet*\n• `ls -la` — List file\n• `grep -rn \"kata\" .` — Cari teks\n• `chmod +x script.sh`\n• `ps aux | grep node`\n• `df -h` — Cek disk"); return true; }
  if (cmd === "pm2help") { await reply("🚀 *PM2 Cheat Sheet*\n• `pm2 start src/index.js --name bot`\n• `pm2 logs bot`\n• `pm2 restart bot`\n• `pm2 status`\n• `pm2 save && pm2 startup`"); return true; }
  if (cmd === "sqlhelp") { await reply("🗄️ *SQL Cheat Sheet*\n• `SELECT * FROM users WHERE active = 1;`\n• `INSERT INTO users (name) VALUES ('Arabs');`\n• `UPDATE users SET role='admin' WHERE id=1;`\n• `DELETE FROM logs WHERE created_at < NOW() - INTERVAL 7 DAY;`"); return true; }
  if (cmd === "regexhelp") { await reply("🔎 *RegEx Cheat Sheet*\n• `\\d+` Angka | `\\w+` Kata | `\\s+` Spasi\n• `^` Awal baris | `$` Akhir baris\n• `+` 1+ | `*` 0+ | `?` Opsional\n• `[a-zA-Z0-9]` Alfanumerik"); return true; }
  if (cmd === "cron") {
    const p = text.trim().split(/\s+/);
    if (p.length !== 5) { await reply(`⏰ Format 5 bagian: *${config.prefix}cron 0 */6 * * **`); return true; }
    await reply(`⏰ *Cron:* \`${text}\`\n• Menit: \`${p[0]}\`\n• Jam: \`${p[1]}\`\n• Tgl: \`${p[2]}\`\n• Bulan: \`${p[3]}\`\n• Hari: \`${p[4]}\``);
    return true;
  }
  if (cmd === "gitignore") {
    const t = text.toLowerCase();
    const out = t.includes("py") ? "__pycache__/\n*.pyc\n.venv/\n.env\n" : "node_modules/\n.env\n.DS_Store\ndist/\n*.log\n";
    await reply("```\n" + out + "```");
    return true;
  }
  if (cmd === "pkgjson") {
    const name = (text || "my-app").toLowerCase().replace(/\s+/g, "-");
    await reply("```\n" + JSON.stringify({ name, version: "1.0.0", type: "module", main: "src/index.js", scripts: { start: "node src/index.js" } }, null, 2) + "\n```");
    return true;
  }
  if (cmd === "dockerfile") {
    const out = text.toLowerCase().includes("py")
      ? "FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install -r requirements.txt\nCOPY . .\nCMD [\"python\", \"main.py\"]"
      : "FROM node:22-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY . .\nCMD [\"npm\", \"start\"]";
    await reply("```\n" + out + "\n```");
    return true;
  }
  if (cmd === "readme") {
    const n = text || "Arabss Project";
    await reply("```\n# " + n + "\n\n## Instalasi\n```bash\nnpm install\nnpm start\n```\n```");
    return true;
  }
  if (cmd === "envtpl") { await reply("```\nPORT=3000\nNODE_ENV=production\nAPI_KEY=your_key_here\nDATABASE_URL=postgres://user:pass@localhost:5432/db\n```"); return true; }

  if (cmd === "csv2json") {
    if (!need("nama,umur\\nBudi,20")) return true;
    const rows = text.trim().split(/\r?\n/).map((r) => r.split(",").map((c) => c.trim()));
    const hdr = rows[0];
    const data = rows.slice(1).map((r) => Object.fromEntries(hdr.map((h, i) => [h, r[i] ?? ""])));
    await reply("```\n" + JSON.stringify(data, null, 2) + "\n```");
    return true;
  }
  if (cmd === "json2csv") {
    if (!need('[{"nama":"Budi","umur":20}]')) return true;
    const arr = JSON.parse(text);
    const hdr = Object.keys(arr[0]);
    const csv = [hdr.join(","), ...arr.map((o) => hdr.map((k) => o[k] ?? "").join(","))].join("\n");
    await reply("```\n" + csv + "\n```");
    return true;
  }
  if (cmd === "json2ts") {
    if (!need('{"id":1,"name":"Arabs","active":true}')) return true;
    const obj = JSON.parse(text);
    const fields = Object.entries(obj).map(([k, v]) => `  ${k}: ${Array.isArray(v) ? "any[]" : typeof v};`).join("\n");
    await reply("```ts\ninterface Root {\n" + fields + "\n}\n```");
    return true;
  }
  if (cmd === "env2json") {
    if (!need("PORT=3000\\nMODE=dev")) return true;
    const obj = Object.fromEntries(text.split(/\r?\n/).filter((l) => l.includes("=")).map((l) => l.split("=").map((s) => s.trim())));
    await reply("```\n" + JSON.stringify(obj, null, 2) + "\n```");
    return true;
  }
  if (cmd === "json2env") {
    if (!need('{"PORT":3000,"MODE":"dev"}')) return true;
    const out = Object.entries(JSON.parse(text)).map(([k, v]) => `${k}=${v}`).join("\n");
    await reply("```\n" + out + "\n```");
    return true;
  }
  if (cmd === "htmlenc") { if (!need("<script>alert(1)</script>")) return true; await reply("`" + text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;") + "`"); return true; }
  if (cmd === "htmldec") { if (!need("&lt;b&gt;Hi&lt;/b&gt;")) return true; await reply(text.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&amp;/g,"&")); return true; }
  if (cmd === "jsmin") { if (!need("const a = 1; // comment")) return true; await reply("`" + text.replace(/\/\/.*$/gm,"").replace(/\s+/g," ").trim() + "`"); return true; }
  if (cmd === "sqlfmt") { if (!need("select id, name from users where active=1")) return true; await reply("```sql\n" + text.replace(/\b(select|from|where|order by|group by|insert into|values|update|set|delete from)\b/gi, (m) => "\n" + m.toUpperCase()).trim() + "\n```"); return true; }
  if (cmd === "xmlfmt") { if (!need("<a><b>hi</b></a>")) return true; await reply("```xml\n" + text.replace(/>\s*</g, ">\n<") + "\n```"); return true; }
  if (cmd === "b64url") { if (!need("Hello World")) return true; await reply("`" + Buffer.from(text).toString("base64url") + "`"); return true; }
  if (cmd === "ascii") { if (!need("ABC")) return true; await reply("`" + [...text].map((c) => c.charCodeAt(0)).join(" ") + "`"); return true; }
  if (cmd === "fromascii") { if (!need("65 66 67")) return true; await reply(text.trim().split(/\s+/).map((n) => String.fromCharCode(Number(n))).join("")); return true; }
  if (cmd === "utf8bytes") { if (!need("Halo 🔥")) return true; const b = Buffer.from(text, "utf8"); await reply(`📦 *${b.length} bytes* | Hex: \`${b.toString("hex")}\``); return true; }

  if (cmd === "hmac") {
    const [sec, ...rest] = text.split("|");
    const msgTxt = rest.join("|").trim();
    if (!sec || !msgTxt) { await reply(`🔐 Contoh: *${config.prefix}hmac rahasia | pesan*`); return true; }
    await reply("🔐 *HMAC-SHA256:*\n`" + crypto.createHmac("sha256", sec.trim()).update(msgTxt).digest("hex") + "`");
    return true;
  }
  if (cmd === "token") {
    const len = Math.max(8, Math.min(64, parseInt(text, 10) || 24));
    await reply(`🔑 *Token (${len}B):*\n\`${crypto.randomBytes(len).toString("hex")}\``);
    return true;
  }
  if (cmd === "bcryptinfo") {
    const m = text.match(/^\$(2[abxy])\$(\d{2})\$(.{22})(.{31})$/);
    if (!m) { await reply(`🔐 Contoh: *${config.prefix}bcryptinfo $2b$10$...*`); return true; }
    await reply(`🔐 *Bcrypt Info*\n• Versi: \`$${m[1]}$\`\n• Cost Rounds: *2^${m[2]}*\n• Salt: \`${m[3]}\``);
    return true;
  }
  if (cmd === "epoch") {
    if (!text || text === "now") {
      const s = Math.floor(Date.now() / 1000);
      await reply(`⏱️ *Epoch Sekarang:* \`${s}\`\n📅 *WIB:* ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}`);
    } else {
      const n = Number(text);
      const d = new Date(n < 1e12 ? n * 1000 : n);
      await reply(`⏱️ *Epoch ${n}:*\n📅 *WIB:* ${d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}`);
    }
    return true;
  }
  if (cmd === "evaljs") {
    const code = rawBody.slice(config.prefix.length).trim().replace(/^evaljs\s*/i, "");
    if (!code) { await reply(`⚡ Contoh: *${config.prefix}evaljs [1,2,3].map(x => x*2)*`); return true; }
    const out = vm.runInNewContext(code, { Math, JSON, Array, Object, String, Number, Date }, { timeout: 500 });
    await reply("⚡ *Hasil:*\n```js\n" + (typeof out === "object" ? JSON.stringify(out, null, 2) : String(out)) + "\n```");
    return true;
  }
  if (cmd === "ts2js") {
    if (!need("const x: number = 10;")) return true;
    await reply("```js\n" + text.replace(/:\s*(string|number|boolean|any|void|unknown)\b/g, "") + "\n```");
    return true;
  }
  if (cmd === "cssvar") {
    const [k = "primary", v = "#38bdf8"] = args;
    await reply(`\`\`\`css\n:root { --${k}: ${v}; }\n.dark { --${k}: ${v}; }\n\`\`\``);
    return true;
  }
  if (cmd === "tailwind") {
    const map = { "flex": "display: flex;", "grid": "display: grid;", "hidden": "display: none;", "p-4": "padding: 1rem;", "m-4": "margin: 1rem;", "rounded-lg": "border-radius: 0.5rem;" };
    await reply(map[text] ? `🎨 \`${text}\` → \`${map[text]}\`` : `🎨 Contoh: *${config.prefix}tailwind flex* (flex/grid/hidden/p-4/m-4/rounded-lg)`);
    return true;
  }
  if (cmd === "nanoid") {
    const len = Math.max(6, Math.min(48, parseInt(text, 10) || 12));
    const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-";
    const id = Array.from({ length: len }, () => chars[crypto.randomInt(0, chars.length)]).join("");
    await reply(`🆔 *NanoID:* \`${id}\``);
    return true;
  }
  if (cmd === "hashfile") {
    if (!need("teks")) return true;
    const h = (a) => crypto.createHash(a).update(text).digest("hex");
    await reply(`#️⃣ *Multi-Hash*\n• MD5: \`${h("md5")}\`\n• SHA1: \`${h("sha1")}\`\n• SHA256: \`${h("sha256")}\``);
    return true;
  }
  if (cmd === "semver") {
    const [v1, v2] = args;
    if (!v1 || !v2) { await reply(`🏷️ Contoh: *${config.prefix}semver 1.2.0 1.10.0*`); return true; }
    const a = v1.replace(/^v/, "").split(".").map(Number), b = v2.replace(/^v/, "").split(".").map(Number);
    let cmp = 0; for (let i = 0; i < 3; i++) { if ((a[i]||0) !== (b[i]||0)) { cmp = (a[i]||0) > (b[i]||0) ? 1 : -1; break; } }
    await reply(`🏷️ *SemVer:* ${v1} ${cmp === 0 ? "==" : cmp > 0 ? ">" : "<"} ${v2}`);
    return true;
  }
  if (cmd === "loremjson") {
    const n = Math.max(1, Math.min(5, parseInt(text, 10) || 2));
    const users = Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `User_${i + 1}`, email: `user${i + 1}@arabss.dev`, active: true }));
    await reply("```json\n" + JSON.stringify(users, null, 2) + "\n```");
    return true;
  }
  if (cmd === "colorpalette") {
    const base = /^#?[0-9a-f]{6}$/i.test(text) ? text.replace("#", "") : crypto.randomBytes(3).toString("hex");
    const r = parseInt(base.slice(0,2), 16), g = parseInt(base.slice(2,4), 16), b = parseInt(base.slice(4,6), 16);
    const hex = (x, y, z) => "#" + [x, y, z].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("").toUpperCase();
    await reply(`🎨 *Color Palette:*\n• ${hex(r-40,g-40,b-40)}\n• ${hex(r,g,b)}\n• ${hex(r+35,g+35,b+35)}\n• ${hex(255-r,255-g,255-b)}\n• ${hex(g,b,r)}`);
    return true;
  }
  if (cmd === "svgicon") {
    const k = text.toLowerCase();
    const icons = {
      circle: '<svg viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="10" fill="currentColor"/></svg>',
      check: '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2" fill="none"/></svg>',
      star: '<svg viewBox="0 0 24 24" width="24" height="24"><polygon points="12,2 15,9 22,9 17,14 19,21 12,17 5,21 7,14 2,9 9,9" fill="currentColor"/></svg>',
    };
    await reply(icons[k] ? "```xml\n" + icons[k] + "\n```" : `📐 Pilihan: *${config.prefix}svgicon circle|check|star*`);
    return true;
  }

  return false;
}
