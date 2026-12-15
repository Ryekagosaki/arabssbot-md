import crypto from "node:crypto";
import os from "node:os";

export const TOOLS50_MENU_ITEMS = [
  { cmd: ".uppercase <teks>", desc: "Ubah teks ke HURUF BESAR" },
  { cmd: ".lowercase <teks>", desc: "Ubah teks ke huruf kecil" },
  { cmd: ".titlecase <teks>", desc: "Kapitalisasi setiap awal kata" },
  { cmd: ".reverse <teks>", desc: "Balikkan urutan karakter teks" },
  { cmd: ".count <teks>", desc: "Hitung karakter, kata, baris & vokal" },
  { cmd: ".alay <teks>", desc: "Ubah teks jadi gaya 4L4y" },
  { cmd: ".spongebob <teks>", desc: "Ubah teks jadi mOcKiNg tExT" },
  { cmd: ".aesthetic <teks>", desc: "Ubah teks jadi ｆｕｌｌｗｉｄｔｈ" },
  { cmd: ".smallcaps <teks>", desc: "Ubah teks jadi ꜱᴍᴀʟʟ ᴄᴀᴘꜱ" },
  { cmd: ".boldfont <teks>", desc: "Ubah teks jadi 𝐁𝐨𝐥𝐝 𝐔𝐧𝐢𝐜𝐨𝐝𝐞" },
  { cmd: ".italicfont <teks>", desc: "Ubah teks jadi 𝐼𝑡𝑎𝑙𝑖𝑐 𝑈𝑛𝐢𝐜𝐨𝐝𝐞" },
  { cmd: ".slug <teks>", desc: "Ubah judul jadi URL slug" },
  { cmd: ".hexenc <teks>", desc: "Encode teks ke Hexadecimal" },
  { cmd: ".hexdec <hex>", desc: "Decode Hexadecimal ke teks" },
  { cmd: ".binenc <teks>", desc: "Encode teks ke Biner (0101)" },
  { cmd: ".bindec <biner>", desc: "Decode Biner ke teks" },
  { cmd: ".urlenc <teks>", desc: "Encode teks ke format URL" },
  { cmd: ".urldec <teks>", desc: "Decode format URL ke teks" },
  { cmd: ".rot13 <teks>", desc: "Enkripsi/Dekripsi sandi ROT13" },
  { cmd: ".uuid", desc: "Generate UUID v4 acak" },
  { cmd: ".jwtdecode <token>", desc: "Decode header & payload JWT Token" },
  { cmd: ".jsonfmt <json>", desc: "Rapikan (prettify) JSON" },
  { cmd: ".jsonmin <json>", desc: "Minify JSON jadi satu baris" },
  { cmd: ".cssmin <css>", desc: "Minify kode CSS" },
  { cmd: ".regex <pola> | <teks>", desc: "Uji pola RegEx terhadap teks" },
  { cmd: ".chmod <755|rwxr-xr-x>", desc: "Konversi permission Linux chmod" },
  { cmd: ".persen <bagian> <total>", desc: "Hitung persentase dari total" },
  { cmd: ".diskon <harga> <persen>", desc: "Hitung harga akhir setelah diskon" },
  { cmd: ".bmi <kg> <cm>", desc: "Hitung Body Mass Index & kategori" },
  { cmd: ".bunga <modal> <%/thn> <bln>", desc: "Hitung estimasi bunga sederhana" },
  { cmd: ".prima <angka>", desc: "Cek bilangan prima & faktornya" },
  { cmd: ".faktorial <n>", desc: "Hitung faktorial n! (BigInt)" },
  { cmd: ".fibonacci <n>", desc: "Tampilkan deret Fibonacci ke-n" },
  { cmd: ".biner <angka>", desc: "Konversi desimal ke biner/oktal/hex" },
  { cmd: ".romawi <angka|romawi>", desc: "Konversi angka ↔ Romawi" },
  { cmd: ".suhu <nilai> <c|f|k|r>", desc: "Konversi suhu C, F, K, Reamur" },
  { cmd: ".byte <nilai> <satuan>", desc: "Konversi B, KB, MB, GB, TB" },
  { cmd: ".kecepatan <nilai> <satuan>", desc: "Konversi km/h, m/s, mph" },
  { cmd: ".timer <detik> [pesan]", desc: "Set pengingat timer (maks 300s)" },
  { cmd: ".koin", desc: "Lempar koin (Gambar / Angka)" },
  { cmd: ".dadu [sisi]", desc: "Lempar dadu acak" },
  { cmd: ".color <hex|random>", desc: "Info warna Hex, RGB & HSL" },
  { cmd: ".lorem [kalimat]", desc: "Generator teks Lorem Ipsum" },
  { cmd: ".username [nama]", desc: "Generator 8 ide username keren" },
  { cmd: ".passwordcheck <pass>", desc: "Analisis kekuatan password" },
  { cmd: ".compare <t1> | <t2>", desc: "Bandingkan kemiripan 2 teks" },
  { cmd: ".sort <a, b, c>", desc: "Urutkan daftar teks/angka" },
  { cmd: ".dedup <a, b, a>", desc: "Hapus item duplikat dari daftar" },
  { cmd: ".countdown <YYYY-MM-DD>", desc: "Hitung mundur hari ke tanggal target" },
  { cmd: ".sysinfo", desc: "Cek spesifikasi OS, CPU, RAM & Uptime" },
];

const SMALL_CAPS = { a:"ᴀ",b:"ʙ",c:"ᴄ",d:"ᴅ",e:"ᴇ",f:"ꜰ",g:"ɢ",h:"ʜ",i:"ɪ",j:"ᴊ",k:"ᴋ",l:"ʟ",m:"ᴍ",n:"ɴ",o:"ᴏ",p:"ᴘ",q:"ǫ",r:"ʀ",s:"ꜱ",t:"ᴛ",u:"ᴜ",v:"ᴠ",w:"ᴡ",x:"x",y:"ʏ",z:"ᴢ" };
const mapRange = (str, uStart, lStart) => [...str].map((c) => {
  const code = c.charCodeAt(0);
  if (code >= 65 && code <= 90) return String.fromCodePoint(uStart + (code - 65));
  if (code >= 97 && code <= 122) return String.fromCodePoint(lStart + (code - 97));
  return c;
}).join("");

export async function handleTools50Command({ cmd, text, args, reply, config }) {
  const need = (ex) => { if (!text) { reply(`🛠️ Contoh: *${config.prefix}${cmd} ${ex}*`); return false; } return true; };

  if (cmd === "uppercase" || cmd === "upper") { if (!need("halo dunia")) return true; await reply(text.toUpperCase()); return true; }
  if (cmd === "lowercase" || cmd === "lower") { if (!need("HALO DUNIA")) return true; await reply(text.toLowerCase()); return true; }
  if (cmd === "titlecase") { if (!need("belajar nodejs di termux")) return true; await reply(text.replace(/\b\w/g, (c) => c.toUpperCase())); return true; }
  if (cmd === "reverse") { if (!need("ArabssBot")) return true; await reply([...text].reverse().join("")); return true; }
  if (cmd === "count") {
    if (!need("Halo dunia!")) return true;
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const lines = text.split(/\r?\n/).length;
    const vowels = (text.match(/[aiueoAIUEO]/g) || []).length;
    await reply(`📊 *Statistik Teks*\n🔤 Karakter: *${text.length}* (tanpa spasi: *${text.replace(/\s/g, "").length}*)\n📝 Kata: *${words}*\n📄 Baris: *${lines}*\n🗣️ Vokal: *${vowels}*`);
    return true;
  }
  if (cmd === "alay") {
    if (!need("aku anak baik")) return true;
    const m = { a:"4", e:"3", i:"1", o:"0", s:"5", g:"9", t:"7" };
    await reply([...text].map((c, i) => m[c.toLowerCase()] || (i % 2 ? c.toUpperCase() : c.toLowerCase())).join(""));
    return true;
  }
  if (cmd === "spongebob") { if (!need("serius amat bang")) return true; await reply([...text].map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join("")); return true; }
  if (cmd === "aesthetic") {
    if (!need("ArabssBot")) return true;
    await reply([...text].map((c) => (c === " " ? "  " : (c.charCodeAt(0) >= 33 && c.charCodeAt(0) <= 126 ? String.fromCharCode(c.charCodeAt(0) + 65248) : c))).join(""));
    return true;
  }
  if (cmd === "smallcaps") { if (!need("ArabssBot MD")) return true; await reply([...text.toLowerCase()].map((c) => SMALL_CAPS[c] || c).join("")); return true; }
  if (cmd === "boldfont") { if (!need("ArabssBot MD")) return true; await reply(mapRange(text, 0x1D400, 0x1D41A)); return true; }
  if (cmd === "italicfont") { if (!need("ArabssBot MD")) return true; await reply(mapRange(text, 0x1D434, 0x1D44E)); return true; }
  if (cmd === "slug") { if (!need("Tutorial Bot WhatsApp 2026!")) return true; await reply(text.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-")); return true; }
  if (cmd === "hexenc") { if (!need("Halo")) return true; await reply("`" + Buffer.from(text, "utf8").toString("hex") + "`"); return true; }
  if (cmd === "hexdec") { if (!need("48616c6f")) return true; await reply(Buffer.from(text.replace(/\s+/g, ""), "hex").toString("utf8")); return true; }
  if (cmd === "binenc") { if (!need("Hi")) return true; await reply("`" + [...Buffer.from(text, "utf8")].map((b) => b.toString(2).padStart(8, "0")).join(" ") + "`"); return true; }
  if (cmd === "bindec") {
    if (!need("01001000 01101001")) return true;
    await reply(Buffer.from(text.trim().split(/\s+/).map((b) => parseInt(b, 2))).toString("utf8"));
    return true;
  }
  if (cmd === "urlenc") { if (!need("halo dunia & kamu")) return true; await reply("`" + encodeURIComponent(text) + "`"); return true; }
  if (cmd === "urldec") { if (!need("halo%20dunia")) return true; await reply(decodeURIComponent(text)); return true; }
  if (cmd === "rot13") {
    if (!need("Halo")) return true;
    await reply(text.replace(/[a-zA-Z]/g, (c) => String.fromCharCode((c <= "Z" ? 90 : 122) >= (c = c.charCodeAt(0) + 13) ? c : c - 26)));
    return true;
  }
  if (cmd === "uuid") { await reply(`🆔 *UUID v4:*\n\`${crypto.randomUUID()}\``); return true; }
  if (cmd === "jwtdecode") {
    if (!need("eyJhbGciOi...")) return true;
    const parts = text.split(".");
    if (parts.length < 2) throw new Error("Format JWT tidak valid.");
    const dec = (s) => JSON.stringify(JSON.parse(Buffer.from(s, "base64url").toString("utf8")), null, 2);
    await reply(`🔑 *JWT Header:*\n\`\`\`\n${dec(parts[0])}\n\`\`\`\n📦 *Payload:*\n\`\`\`\n${dec(parts[1])}\n\`\`\``);
    return true;
  }
  if (cmd === "jsonfmt") { if (!need('{"a":1,"b":2}')) return true; await reply("```\n" + JSON.stringify(JSON.parse(text), null, 2) + "\n```"); return true; }
  if (cmd === "jsonmin") { if (!need('{\n  "a": 1\n}')) return true; await reply("`" + JSON.stringify(JSON.parse(text)) + "`"); return true; }
  if (cmd === "cssmin") { if (!need("body { color: red; }")) return true; await reply("`" + text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*([{}:;,])\s*/g, "$1").replace(/\s+/g, " ").trim() + "`"); return true; }
  if (cmd === "regex") {
    const [pat, ...rest] = text.split("|");
    const sample = rest.join("|").trim();
    if (!pat || !sample) { await reply(`🔎 Contoh: *${config.prefix}regex \\d+ | Order 123 dan 456*`); return true; }
    const matches = sample.match(new RegExp(pat.trim(), "g")) || [];
    await reply(`🔎 *RegEx Match (${matches.length}):*\n${matches.length ? matches.map((m) => `• \`${m}\``).join("\n") : "_Tidak ada yang cocok_"}`);
    return true;
  }
  if (cmd === "chmod") {
    if (!need("755")) return true;
    if (/^[0-7]{3}$/.test(text)) {
      const map = ["---","--x","-w-","-wx","r--","r-x","rw-","rwx"];
      await reply(`🔐 *chmod ${text}* = \`${[...text].map((d) => map[Number(d)]).join("")}\``);
    } else if (/^[rwx-]{9}$/.test(text)) {
      const val = [0, 3, 6].map((i) => (text[i] === "r" ? 4 : 0) + (text[i + 1] === "w" ? 2 : 0) + (text[i + 2] === "x" ? 1 : 0)).join("");
      await reply(`🔐 *${text}* = \`chmod ${val}\``);
    } else {
      await reply("❌ Masukkan 3 digit oktal (misal `755`) atau 9 karakter (`rwxr-xr-x`).");
    }
    return true;
  }
  if (cmd === "persen") {
    const [a, b] = args.map(Number);
    if (!b) { await reply(`📊 Contoh: *${config.prefix}persen 25 200*`); return true; }
    await reply(`📊 ${a} dari ${b} = *${((a / b) * 100).toFixed(2)}%*`);
    return true;
  }
  if (cmd === "diskon") {
    const [harga, disc] = args.map(Number);
    if (!harga || isNaN(disc)) { await reply(`🏷️ Contoh: *${config.prefix}diskon 150000 20*`); return true; }
    const pot = harga * (disc / 100);
    await reply(`🏷️ *Hitung Diskon ${disc}%*\n💵 Harga Awal: Rp ${harga.toLocaleString("id-ID")}\n✂️ Hemat: Rp ${pot.toLocaleString("id-ID")}\n✅ Bayar: *Rp ${(harga - pot).toLocaleString("id-ID")}*`);
    return true;
  }
  if (cmd === "bmi") {
    const [kg, cm] = args.map(Number);
    if (!kg || !cm) { await reply(`⚖️ Contoh: *${config.prefix}bmi 65 170*`); return true; }
    const bmi = kg / ((cm / 100) ** 2);
    const kat = bmi < 18.5 ? "Kurus" : bmi < 25 ? "Normal / Ideal" : bmi < 30 ? "Gemuk" : "Obesitas";
    await reply(`⚖️ *BMI:* *${bmi.toFixed(1)}* (${kat})`);
    return true;
  }
  if (cmd === "bunga") {
    const [modal, rate, bln] = args.map(Number);
    if (!modal || isNaN(rate) || !bln) { await reply(`💰 Contoh: *${config.prefix}bunga 1000000 12 6*`); return true; }
    const b = modal * (rate / 100) * (bln / 12);
    await reply(`💰 *Bunga ${rate}%/thn (${bln} bln)*\n📈 Bunga: Rp ${Math.round(b).toLocaleString("id-ID")}\n💵 Total: *Rp ${Math.round(modal + b).toLocaleString("id-ID")}*`);
    return true;
  }
  if (cmd === "prima") {
    const n = parseInt(text, 10);
    if (isNaN(n) || n < 2 || n > 1e9) { await reply(`🔢 Contoh: *${config.prefix}prima 97*`); return true; }
    let div = 0;
    for (let i = 2; i * i <= n; i++) { if (n % i === 0) { div = i; break; } }
    await reply(div === 0 ? `✅ *${n}* adalah bilangan PRIMA.` : `❌ *${n}* BUKAN prima (habis dibagi ${div}).`);
    return true;
  }
  if (cmd === "faktorial") {
    const n = parseInt(text, 10);
    if (isNaN(n) || n < 0 || n > 100) { await reply(`❗ Contoh: *${config.prefix}faktorial 10* (0–100)`); return true; }
    let r = 1n; for (let i = 2n; i <= BigInt(n); i++) r *= i;
    await reply(`❗ *${n}!* = \`${r.toString()}\``);
    return true;
  }
  if (cmd === "fibonacci") {
    const n = Math.max(1, Math.min(40, parseInt(text, 10) || 10));
    const arr = [0, 1];
    for (let i = 2; i < n; i++) arr.push(arr[i - 1] + arr[i - 2]);
    await reply(`🐚 *Fibonacci (${n} suku):*\n${arr.slice(0, n).join(", ")}`);
    return true;
  }
  if (cmd === "biner") {
    const n = parseInt(text, 10);
    if (isNaN(n)) { await reply(`💻 Contoh: *${config.prefix}biner 255*`); return true; }
    await reply(`💻 *Konversi ${n}*\n• Biner: \`${n.toString(2)}\`\n• Oktal: \`${n.toString(8)}\`\n• Hex: \`${n.toString(16).toUpperCase()}\``);
    return true;
  }
  if (cmd === "romawi") {
    if (!need("2026")) return true;
    const map = [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];
    if (/^\d+$/.test(text)) {
      let n = parseInt(text, 10), out = "";
      if (n < 1 || n > 3999) throw new Error("Rentang 1–3999");
      for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
      await reply(`🏛️ *${text}* = *${out}*`);
    } else {
      const vals = { I:1, V:5, X:10, L:50, C:100, D:500, M:1000 };
      const u = text.toUpperCase();
      let total = 0;
      for (let i = 0; i < u.length; i++) {
        const cur = vals[u[i]] || 0, nxt = vals[u[i + 1]] || 0;
        total += cur < nxt ? -cur : cur;
      }
      await reply(`🏛️ *${u}* = *${total}*`);
    }
    return true;
  }
  if (cmd === "suhu") {
    const m = text.toLowerCase().match(/^(-?[\d.]+)\s*([cfkr])$/);
    if (!m) { await reply(`🌡️ Contoh: *${config.prefix}suhu 36 c* (c/f/k/r)`); return true; }
    const v = parseFloat(m[1]), u = m[2];
    const c = u === "c" ? v : u === "f" ? (v - 32) * 5 / 9 : u === "k" ? v - 273.15 : v * 5 / 4;
    await reply(`🌡️ *Konversi Suhu*\n• Celsius: *${c.toFixed(2)} °C*\n• Fahrenheit: *${(c * 9 / 5 + 32).toFixed(2)} °F*\n• Kelvin: *${(c + 273.15).toFixed(2)} K*\n• Reamur: *${(c * 4 / 5).toFixed(2)} °R*`);
    return true;
  }
  if (cmd === "byte") {
    const m = text.toLowerCase().match(/^([\d.]+)\s*(b|kb|mb|gb|tb)$/);
    if (!m) { await reply(`💾 Contoh: *${config.prefix}byte 2 gb*`); return true; }
    const mult = { b: 1, kb: 1024, mb: 1024**2, gb: 1024**3, tb: 1024**4 };
    const bytes = parseFloat(m[1]) * mult[m[2]];
    await reply(`💾 *Konversi Data*\n• B: *${bytes.toLocaleString("id-ID")}*\n• KB: *${(bytes / 1024).toFixed(2)}*\n• MB: *${(bytes / 1024**2).toFixed(2)}*\n• GB: *${(bytes / 1024**3).toFixed(4)}*\n• TB: *${(bytes / 1024**4).toFixed(6)}*`);
    return true;
  }
  if (cmd === "kecepatan") {
    const m = text.toLowerCase().match(/^([\d.]+)\s*(kmh|ms|mph)$/);
    if (!m) { await reply(`🏎️ Contoh: *${config.prefix}kecepatan 100 kmh*`); return true; }
    const v = parseFloat(m[1]), u = m[2];
    const ms = u === "ms" ? v : u === "kmh" ? v / 3.6 : v * 0.44704;
    await reply(`🏎️ *Konversi Kecepatan*\n• m/s: *${ms.toFixed(2)}*\n• km/h: *${(ms * 3.6).toFixed(2)}*\n• mph: *${(ms / 0.44704).toFixed(2)}*`);
    return true;
  }
  if (cmd === "timer") {
    const sec = Math.max(1, Math.min(300, parseInt(args[0], 10) || 0));
    if (!sec) { await reply(`⏲️ Contoh: *${config.prefix}timer 10 Angkat jemuran* (maks 300 detik)`); return true; }
    const msgTxt = args.slice(1).join(" ") || "Waktu habis!";
    await reply(`⏲️ Timer diset untuk *${sec} detik*.`);
    setTimeout(() => { reply(`🔔 *TIMER (${sec}s):* ${msgTxt}`).catch(() => {}); }, sec * 1000);
    return true;
  }
  if (cmd === "koin") { await reply(`🪙 Hasil lempar koin: *${crypto.randomInt(0, 2) ? "GAMBAR" : "ANGKA"}*`); return true; }
  if (cmd === "dadu") { const s = Math.max(2, Math.min(1000, parseInt(text, 10) || 6)); await reply(`🎲 Dadu (${s} sisi): *${crypto.randomInt(1, s + 1)}*`); return true; }
  if (cmd === "color") {
    const hex = /^#?[0-9a-f]{6}$/i.test(text) ? (text.startsWith("#") ? text : "#" + text) : "#" + crypto.randomBytes(3).toString("hex");
    const n = parseInt(hex.slice(1), 16);
    await reply(`🎨 *Info Warna*\n• HEX: \`${hex.toUpperCase()}\`\n• RGB: \`rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})\``);
    return true;
  }
  if (cmd === "lorem") {
    const count = Math.max(1, Math.min(10, parseInt(text, 10) || 3));
    const s = ["Lorem ipsum dolor sit amet, consectetur adipiscing elit.", "Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.", "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris."];
    await reply(Array.from({ length: count }, (_, i) => s[i % s.length]).join(" "));
    return true;
  }
  if (cmd === "username") {
    const base = (text || "arabs").toLowerCase().replace(/[^a-z0-9]/g, "") || "arabs";
    const list = [`${base}.dev`, `x_${base}_x`, `${base}official`, `itz.${base}`, `${base}99`, `the_${base}`, `${base}.exe`, `cyber${base}`];
    await reply(`🪪 *Ide Username (${base}):*\n` + list.map((u) => `• \`${u}\``).join("\n"));
    return true;
  }
  if (cmd === "passwordcheck") {
    if (!need("Rahasia123!")) return true;
    let score = 0;
    if (text.length >= 8) score++; if (text.length >= 12) score++;
    if (/[a-z]/.test(text) && /[A-Z]/.test(text)) score++;
    if (/\d/.test(text)) score++; if (/[^a-zA-Z0-9]/.test(text)) score++;
    const label = score <= 2 ? "Lemah 🔴" : score <= 3 ? "Sedang 🟡" : "Kuat 🟢";
    await reply(`🛡️ *Kekuatan Password:* *${label}* (${score}/5)\nPanjang: ${text.length} karakter`);
    return true;
  }
  if (cmd === "compare") {
    const [t1, t2] = text.split("|").map((s) => s.trim());
    if (!t1 || !t2) { await reply(`⚖️ Contoh: *${config.prefix}compare teks satu | teks dua*`); return true; }
    const s1 = new Set(t1.toLowerCase().split(/\s+/)), s2 = new Set(t2.toLowerCase().split(/\s+/));
    const inter = [...s1].filter((x) => s2.has(x)).length;
    const union = new Set([...s1, ...s2]).size;
    await reply(`⚖️ *Perbandingan Teks*\n• Sama persis: *${t1 === t2 ? "Ya" : "Tidak"}*\n• Kemiripan kata: *${((inter / union) * 100).toFixed(1)}%*`);
    return true;
  }
  if (cmd === "sort") {
    if (!need("jeruk, apel, mangga")) return true;
    const arr = text.split(",").map((s) => s.trim()).filter(Boolean);
    const allNum = arr.every((x) => !isNaN(Number(x)));
    arr.sort(allNum ? (a, b) => Number(a) - Number(b) : (a, b) => a.localeCompare(b));
    await reply(`📶 *Hasil Urut:*\n${arr.join(", ")}`);
    return true;
  }
  if (cmd === "dedup") {
    if (!need("a, b, a, c, b")) return true;
    const uniq = [...new Set(text.split(",").map((s) => s.trim()).filter(Boolean))];
    await reply(`🧹 *Tanpa Duplikat (${uniq.length}):*\n${uniq.join(", ")}`);
    return true;
  }
  if (cmd === "countdown") {
    const m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) { await reply(`📆 Contoh: *${config.prefix}countdown 2027-01-01*`); return true; }
    const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const diff = Math.ceil((target - new Date()) / 86400000);
    await reply(`📆 *Countdown ke ${text}:* *${diff >= 0 ? `${diff} hari lagi` : `${Math.abs(diff)} hari yang lalu`}*`);
    return true;
  }
  if (cmd === "sysinfo") {
    const ramUsed = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
    const up = Math.floor(process.uptime());
    await reply(`🖥️ *System Info*\n• OS: ${os.platform()} (${os.arch()})\n• CPU: ${os.cpus()?.[0]?.model || "ARM64"}\n• Node.js: ${process.version}\n• Bot RAM: ${ramUsed} MB\n• Uptime: ${up} detik`);
    return true;
  }

  return false;
}
