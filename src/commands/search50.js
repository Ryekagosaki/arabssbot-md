import { getCached, setCached } from "../lib/smart-cache.js";
import { fetchWithRetry } from "../lib/http-retry.js";
export const SEARCH50_COMMANDS = [
  "wiki", "wikien", "kamus", "sinonim", "antonim", "rima", "berita", "infodev", "quote", "fakta",
  "anime", "manga", "karakter", "topanime", "animequote", "film", "buku", "minecraft", "roblox", "mlbb",
  "jadwalsholat", "quran", "surat", "asmaulhusna", "doa", "niatsholat", "kisahnabi", "hijriah", "puasa", "dzikir",
  "cuaca", "gempa", "negara", "kodepos", "nasa", "iss", "unsur", "planet", "kucing", "anjing",
  "kurs", "crypto", "topcrypto", "github", "npm", "pypi", "resep", "minuman", "cekdomain", "cekipinfo"
];

const UA = { "User-Agent": "ArabssBot-MD/2.0 (Termux)" };

const ELEMENTS = {
  H: "Hidrogen (1) — Gas paling ringan di alam semesta",
  HE: "Helium (2) — Gas mulia pengisi balon",
  C: "Karbon (6) — Dasar semua senyawa organik",
  N: "Nitrogen (7) — 78% komposisi atmosfer Bumi",
  O: "Oksigen (8) — Unsur vital pernapasan",
  NA: "Natrium (11) — Logam alkali reaktif (garam dapur NaCl)",
  MG: "Magnesium (12) — Logam ringan untuk paduan",
  AL: "Aluminium (13) — Logam ringan tahan karat",
  SI: "Silikon (14) — Bahan utama chip semikonduktor",
  FE: "Besi (26) — Logam paling banyak digunakan di industri",
  CU: "Tembaga (29) — Konduktor listrik terbaik",
  AG: "Perak (47) — Konduktivitas termal & listrik tertinggi",
  AU: "Emas (79) — Logam mulia tahan korosi",
  U: "Uranium (92) — Unsur radioaktif bahan bakar nuklir"
};

const PLANETS = {
  merkurius: "Merkurius — Planet terkecil & terdekat ke Matahari (0 satelit, orbit 88 hari).",
  venus: "Venus — Planet terpanas (~465°C) karena efek rumah kaca ekstrem, berotasi terbalik.",
  bumi: "Bumi — Satu-satunya planet berpenghuni yang diketahui (1 satelit: Bulan, 365.25 hari).",
  mars: "Mars — Planet Merah dengan gunung tertinggi di tata surya (Olympus Mons).",
  jupiter: "Jupiter — Planet terbesar di tata surya, punya Bintik Merah Raksasa & 95+ bulan.",
  saturnus: "Saturnus — Terkenal dengan cincin es & debunya yang megah.",
  uranus: "Uranus — Raksasa es berwarna biru kehijauan dengan kemiringan sumbu 98°.",
  neptunus: "Neptunus — Planet terjauh dengan angin supersonik tercepat di tata surya."
};

const DOA_LIST = {
  tidur: "Bismika Allahumma ahyaa wa bismika amuut.\n(Dengan nama-Mu ya Allah aku hidup dan dengan nama-Mu aku mati.)",
  makan: "Allahumma baarik lanaa fiimaa rozaqtanaa wa qinaa 'adzaaban naar.\n(Ya Allah berkahilah rezeki yang Engkau berikan kepada kami dan lindungilah kami dari siksa neraka.)",
  belajar: "Robbi zidnii 'ilmaa warzuqnii fahmaa.\n(Ya Tuhanku, tambahkanlah aku ilmu dan berilah aku pemahaman.)",
  keluar: "Bismillahi tawakkaltu 'alallah, laa haula wa laa quwwata illaa billah.\n(Dengan nama Allah aku bertawakal kepada Allah, tiada daya dan upaya selain dengan-Nya.)"
};

async function fetchJson(url, opts = {}) {
  const isGet = !opts.method || opts.method.toUpperCase() === "GET";
  if (isGet) {
    const hit = getCached(url);
    if (hit) return hit;
  }
  const r = await fetchWithRetry(url, { headers: UA, ...opts });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = await r.json();
  if (isGet) setCached(url, data, 180000);
  return data;
}

export async function handleSearch50Command({ sock, msg, cmd, args, text, jid, reply }) {
  if (!SEARCH50_COMMANDS.includes(cmd)) return false;

  try {
    switch (cmd) {
      case "wiki":
      case "wikien": {
        if (!text) return await reply(`📚 Contoh: *.${cmd} Indonesia*`), true;
        const lang = cmd === "wikien" ? "en" : "id";
        const d = await fetchJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(text)}`);
        await reply(`📖 *WIKIPEDIA (${lang.toUpperCase()}): ${d.title}*\n\n${d.extract || "Tidak ada ringkasan."}\n\n🔗 ${d.content_urls?.desktop?.page || ""}`);
        return true;
      }

      case "kamus": {
        if (!text) return await reply("📖 Contoh: *.kamus resilience*"), true;
        const d = await fetchJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(args[0])}`);
        const entry = d[0];
        const m = entry.meanings?.[0];
        const def = m?.definitions?.[0];
        await reply(`📘 *${entry.word}* (${entry.phonetic || "-"})\n• Jenis: _${m?.partOfSpeech || "-"}_\n• Definisi: ${def?.definition || "-"}\n• Contoh: _${def?.example || "-"}_`);
        return true;
      }

      case "sinonim":
      case "antonim":
      case "rima": {
        if (!args[0]) return await reply(`Contoh: *.${cmd} happy*`), true;
        const rel = cmd === "sinonim" ? "rel_syn" : cmd === "antonim" ? "rel_ant" : "rel_rhy";
        const d = await fetchJson(`https://api.datamuse.com/words?${rel}=${encodeURIComponent(args[0])}&max=15`);
        if (!d.length) return await reply("❌ Tidak ditemukan."), true;
        await reply(`🔤 *${cmd.toUpperCase()} "${args[0]}":*\n${d.map((x) => x.word).join(", ")}`);
        return true;
      }

      case "berita": {
        const ids = await fetchJson("https://hacker-news.firebaseio.com/v0/topstories.json");
        const top = await Promise.all(ids.slice(0, 6).map((id) => fetchJson(`https://hacker-news.firebaseio.com/v0/item/${id}.json`)));
        const list = top.map((t, i) => `${i + 1}. *${t.title}*\n   🔗 ${t.url || `https://news.ycombinator.com/item?id=${t.id}`}`).join("\n");
        await reply(`📰 *TOP TECH NEWS (Hacker News)*\n\n${list}`);
        return true;
      }

      case "infodev": {
        const arts = await fetchJson("https://dev.to/api/articles?top=1&per_page=6");
        const list = arts.map((a, i) => `${i + 1}. *${a.title}*\n   👤 ${a.user?.name} | 🔗 ${a.url}`).join("\n");
        await reply(`💻 *TRENDING ARTIKEL DEVELOPER*\n\n${list}`);
        return true;
      }

      case "quote": {
        const d = await fetchJson("https://dummyjson.com/quotes/random");
        await reply(`💬 _"${d.quote}"_\n\n— *${d.author}*`);
        return true;
      }

      case "fakta": {
        const d = await fetchJson("https://uselessfacts.jsph.pl/api/v2/facts/random");
        await reply(`🧠 *Fakta Unik:*\n${d.text}`);
        return true;
      }

      case "anime":
      case "manga": {
        if (!text) return await reply(`🎌 Contoh: *.${cmd} Jujutsu Kaisen*`), true;
        const d = await fetchJson(`https://api.jikan.moe/v4/${cmd}?q=${encodeURIComponent(text)}&limit=1`);
        const a = d.data?.[0];
        if (!a) return await reply("❌ Tidak ditemukan."), true;
        const cap = `🎌 *${a.title}*\n• Score: ⭐ ${a.score || "-"}\n• Status: ${a.status || "-"}\n• Eps/Ch: ${a.episodes || a.chapters || "-"}\n• Sinopsis: ${(a.synopsis || "").slice(0, 450)}...`;
        const imgUrl = a.images?.jpg?.large_image_url;
        if (imgUrl) {
          const buf = Buffer.from(await (await fetch(imgUrl)).arrayBuffer());
          await sock.sendMessage(jid, { image: buf, caption: cap }, { quoted: msg });
        } else await reply(cap);
        return true;
      }

      case "karakter": {
        if (!text) return await reply("🎌 Contoh: *.karakter Gojo Satoru*"), true;
        const d = await fetchJson(`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(text)}&limit=1`);
        const c = d.data?.[0];
        if (!c) return await reply("❌ Karakter tidak ditemukan."), true;
        const cap = `👤 *${c.name}* (${c.name_kanji || "-"})\n❤️ Favorites: ${c.favorites}\n\n${(c.about || "").slice(0, 500)}...`;
        const imgUrl = c.images?.jpg?.image_url;
        if (imgUrl) {
          const buf = Buffer.from(await (await fetch(imgUrl)).arrayBuffer());
          await sock.sendMessage(jid, { image: buf, caption: cap }, { quoted: msg });
        } else await reply(cap);
        return true;
      }

      case "topanime": {
        const d = await fetchJson("https://api.jikan.moe/v4/top/anime?limit=10");
        const list = (d.data || []).map((a, i) => `${i + 1}. *${a.title}* — ⭐ ${a.score}`).join("\n");
        await reply(`🏆 *TOP 10 ANIME (MyAnimeList)*\n\n${list}`);
        return true;
      }

      case "animequote": {
        const quotes = [
          `"Jangan menyerah, awal yang sulit selalu melahirkan akhir yang indah." — Naruto Uzumaki`,
          `"Kalau kamu tidak mengambil risiko, kamu tidak bisa menciptakan masa depan." — Monkey D. Luffy`,
          `"Ketakutan bukanlah kejahatan. Itu memberitahumu apa kelemahanmu." — Gildarts Clive`,
          `"Orang yang melanggar aturan disebut sampah, tapi yang meninggalkan temannya lebih rendah dari sampah." — Kakashi Hatake`
        ];
        await reply(`✨ ${quotes[Math.floor(Math.random() * quotes.length)]}`);
        return true;
      }

      case "film": {
        if (!text) return await reply("🎬 Contoh: *.film Breaking Bad*"), true;
        const d = await fetchJson(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(text)}`);
        const s = d[0]?.show;
        if (!s) return await reply("❌ Tidak ditemukan."), true;
        const clean = (s.summary || "").replace(/<[^>]+>/g, "");
        await reply(`🎬 *${s.name}*\n• Genre: ${(s.genres || []).join(", ") || "-"}\n• Rating: ⭐ ${s.rating?.average || "-"}\n• Status: ${s.status}\n\n${clean.slice(0, 500)}`);
        return true;
      }

      case "buku": {
        if (!text) return await reply("📚 Contoh: *.buku Atomic Habits*"), true;
        const d = await fetchJson(`https://openlibrary.org/search.json?q=${encodeURIComponent(text)}&limit=5`);
        if (!d.docs?.length) return await reply("❌ Buku tidak ditemukan."), true;
        const list = d.docs.map((b, i) => `${i + 1}. *${b.title}* — ${b.author_name?.[0] || "Anonim"} (${b.first_publish_year || "-"})`).join("\n");
        await reply(`📚 *HASIL PENCARIAN BUKU:*\n\n${list}`);
        return true;
      }

      case "minecraft": {
        if (!args[0]) return await reply("⛏️ Contoh: *.minecraft play.hypixel.net*"), true;
        const d = await fetchJson(`https://api.mcsrvstat.us/3/${encodeURIComponent(args[0])}`);
        if (!d.online) return await reply(`🔴 Server *${args[0]}* sedang OFFLINE.`);
        await reply(`🟢 *MINECRAFT SERVER ONLINE*\n• Host: *${args[0]}*\n• Versi: ${d.version || "-"}\n• Pemain: *${d.players?.online || 0}/${d.players?.max || 0}*\n• MOTD: ${(d.motd?.clean || []).join(" ")}`);
        return true;
      }

      case "roblox": {
        if (!args[0]) return await reply("🧱 Contoh: *.roblox Builderman*"), true;
        const d = await fetchJson("https://users.roblox.com/v1/usernames/users", {
          method: "POST",
          headers: { ...UA, "Content-Type": "application/json" },
          body: JSON.stringify({ usernames: [args[0]], excludeBannedUsers: false })
        });
        const u = d.data?.[0];
        if (!u) return await reply("❌ Username Roblox tidak ditemukan."), true;
        await reply(`🧱 *ROBLOX USER*\n• Username: *${u.name}*\n• Display: ${u.displayName}\n• ID: \`${u.id}\`\n• Link: https://www.roblox.com/users/${u.id}/profile`);
        return true;
      }

      case "mlbb": {
        const tips = {
          tank: "🛡️ *Tank/Roamer:* Fokus buka map, lindungi MM/Mage, pasang item Dominance Ice untuk anti-regen.",
          mm: "🏹 *Marksman:* Jaga positioning, farming objektif, pakai Wind of Nature saat lawan physical burst.",
          mage: "🔮 *Mage:* Rotasi cepat bantu side lane, simpan Winter Crown/Immortality di late game.",
          assassin: "🗡️ *Assassin:* Incar backline lawan (MM/Mage), perhatikan cooldown CC musuh."
        };
        const r = (args[0] || "").toLowerCase();
        await reply(tips[r] || "🎮 *Tips MLBB:* Pilih role: *.mlbb tank | mm | mage | assassin*");
        return true;
      }

      case "jadwalsholat": {
        const city = text || "Jakarta";
        const d = await fetchJson(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=Indonesia&method=20`);
        const t = d.data?.timings;
        if (!t) return await reply("❌ Kota tidak ditemukan."), true;
        await reply(`🕌 *JADWAL SHOLAT — ${city.toUpperCase()}*\n📅 ${d.data?.date?.readable}\n\n• Imsak: ${t.Imsak}\n• Subuh: ${t.Fajr}\n• Dzuhur: ${t.Dhuhr}\n• Ashar: ${t.Asr}\n• Maghrib: ${t.Maghrib}\n• Isya: ${t.Isha}`);
        return true;
      }

      case "quran": {
        const ref = args[0] || "1:1";
        const d = await fetchJson(`https://api.alquran.cloud/v1/ayah/${encodeURIComponent(ref)}/editions/quran-uthmani,id.indonesian`);
        const ar = d.data?.[0];
        const idn = d.data?.[1];
        if (!ar) return await reply("Contoh: *.quran 2:255* atau *.quran 1:1*"), true;
        await reply(`📖 *QS. ${ar.surah?.englishName} (${ar.surah?.number}:${ar.numberInSurah})*\n\n${ar.text}\n\n_"${idn?.text || ""}"_`);
        return true;
      }

      case "surat": {
        const num = parseInt(args[0], 10) || 1;
        const d = await fetchJson(`https://api.alquran.cloud/v1/surah/${num}`);
        const s = d.data;
        await reply(`🕌 *Surat ke-${s.number}: ${s.englishName}* (${s.name})\n• Arti: ${s.englishNameTranslation}\n• Jumlah Ayat: *${s.numberOfAyahs}*\n• Turun di: ${s.revelationType}`);
        return true;
      }

      case "asmaulhusna": {
        await reply("✨ *Asmaul Husna (Pembuka):*\n1. Ar-Rahman (Maha Pengasih)\n2. Ar-Rahim (Maha Penyayang)\n3. Al-Malik (Maha Merajai)\n4. Al-Quddus (Maha Suci)\n5. As-Salam (Maha Memberi Kesejahteraan)\n6. Al-Mu'min (Maha Terpercaya)\n7. Al-Muhaimin (Maha Memelihara)\n8. Al-Aziz (Maha Perkasa)");
        return true;
      }

      case "doa": {
        const k = (args[0] || "belajar").toLowerCase();
        await reply(DOA_LIST[k] ? `🤲 *Doa ${k}:*\n\n${DOA_LIST[k]}` : `🤲 Pilih doa: *${Object.keys(DOA_LIST).join(" | ")}*`);
        return true;
      }

      case "niatsholat": {
        await reply("🕌 *Niat Sholat Fardhu:*\n• Subuh: _Ushalli fardhash shubhi rak'ataini..._\n• Dzuhur: _Ushalli fardhazh zhuhri arba'a raka'aatin..._\n• Ashar: _Ushalli fardhal 'ashri arba'a raka'aatin..._\n• Maghrib: _Ushalli fardhal maghribi tsalaatsa raka'aatin..._\n• Isya: _Ushalli fardhal 'isyaa'i arba'a raka'aatin..._");
        return true;
      }

      case "kisahnabi": {
        await reply("📜 *25 Nabi & Rasul:*\nAdam, Idris, Nuh, Hud, Shaleh, Ibrahim, Luth, Ismail, Ishaq, Ya'qub, Yusuf, Ayyub, Syu'aib, Musa, Harun, Dzulkifli, Dawud, Sulaiman, Ilyas, Ilyasa', Yunus, Zakariya, Yahya, Isa, Muhammad SAW.");
        return true;
      }

      case "hijriah": {
        const now = new Date();
        const dd = `${String(now.getDate()).padStart(2, "0")}-${String(now.getMonth() + 1).padStart(2, "0")}-${now.getFullYear()}`;
        const d = await fetchJson(`https://api.aladhan.com/v1/gToH?date=${dd}`);
        const h = d.data?.hijri;
        await reply(`🌙 *Kalender Hijriah Hari Ini:*\n*${h.day} ${h.month?.en} ${h.year} H*`);
        return true;
      }

      case "puasa": {
        await reply("🌙 *Puasa Sunnah:*\n• Senin & Kamis\n• Ayyamul Bidh (tgl 13, 14, 15 Hijriah)\n• Puasa Arafah (9 Dzulhijjah)\n• Puasa Asyura (10 Muharram)\n• Puasa Syawal (6 hari di bulan Syawal)");
        return true;
      }

      case "dzikir": {
        await reply("📿 *Dzikir Ringkas Harian:*\n• Subhanallah (33x)\n• Alhamdulillah (33x)\n• Allahu Akbar (33x)\n• Astaghfirullahal 'adzim (100x)\n• Laa ilaaha illallah");
        return true;
      }

      case "cuaca": {
        const city = text || "Jakarta";
        const d = await fetchJson(`https://wttr.in/${encodeURIComponent(city)}?format=j1`);
        const cur = d.current_condition?.[0];
        if (!cur) return await reply("❌ Data cuaca tidak tersedia."), true;
        await reply(`⛅ *CUACA — ${city.toUpperCase()}*\n• Kondisi: ${cur.weatherDesc?.[0]?.value}\n• Suhu: *${cur.temp_C}°C* (Terasa ${cur.FeelsLikeC}°C)\n• Kelembapan: ${cur.humidity}%\n• Angin: ${cur.windspeedKmph} km/j`);
        return true;
      }

      case "gempa": {
        const d = await fetchJson("https://data.bmkg.go.id/Data/autogempa.json");
        const g = d.Infogempa?.gempa;
        if (!g) return await reply("❌ Gagal mengambil data BMKG."), true;
        await reply(`🌋 *INFO GEMPA TERBARU BMKG*\n• Waktu: ${g.Tanggal}, ${g.Jam}\n• Magnitudo: *${g.Magnitude} SR*\n• Kedalaman: ${g.Kedalaman}\n• Lokasi: ${g.Wilayah}\n• Potensi: ${g.Potensi}`);
        return true;
      }

      case "negara": {
        if (!text) return await reply("🌍 Contoh: *.negara Indonesia*"), true;
        const d = await fetchJson(`https://restcountries.com/v3.1/name/${encodeURIComponent(text)}`);
        const c = d[0];
        const curr = Object.values(c.currencies || {})[0];
        await reply(`${c.flag || "🏳️"} *${c.name?.common}*\n• Ibukota: ${c.capital?.[0] || "-"}\n• Region: ${c.region} (${c.subregion || "-"})\n• Populasi: *${Number(c.population).toLocaleString("id-ID")}*\n• Mata Uang: ${curr ? `${curr.name} (${curr.symbol})` : "-"}`);
        return true;
      }

      case "kodepos": {
        if (!text) return await reply("📍 Contoh: *.kodepos Jatinegara Jakarta*"), true;
        const d = await fetchJson(`https://nominatim.openstreetmap.org/search?format=json&limit=3&q=${encodeURIComponent(text)}`);
        if (!d.length) return await reply("❌ Lokasi tidak ditemukan."), true;
        const list = d.map((p, i) => `${i + 1}. ${p.display_name}\n   📍 \`${p.lat}, ${p.lon}\``).join("\n");
        await reply(`📍 *HASIL LOKASI:*\n\n${list}`);
        return true;
      }

      case "nasa": {
        const d = await fetchJson("https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY");
        if (d.media_type === "image" && d.url) {
          const buf = Buffer.from(await (await fetch(d.url)).arrayBuffer());
          await sock.sendMessage(jid, { image: buf, caption: `🚀 *NASA APOD: ${d.title}*\n\n${(d.explanation || "").slice(0, 500)}...` }, { quoted: msg });
        } else {
          await reply(`🚀 *NASA APOD: ${d.title}*\n🔗 ${d.url}\n\n${(d.explanation || "").slice(0, 600)}`);
        }
        return true;
      }

      case "iss": {
        const d = await fetchJson("http://api.open-notify.org/iss-now.json");
        await reply(`🛰️ *Posisi Stasiun Luar Angkasa (ISS) Saat Ini:*\n• Latitude: \`${d.iss_position?.latitude}\`\n• Longitude: \`${d.iss_position?.longitude}\``);
        return true;
      }

      case "unsur": {
        const k = (args[0] || "AU").toUpperCase();
        await reply(ELEMENTS[k] ? `🧪 *${k}:* ${ELEMENTS[k]}` : `🧪 Simbol tersedia: *${Object.keys(ELEMENTS).join(", ")}*`);
        return true;
      }

      case "planet": {
        const k = (args[0] || "").toLowerCase();
        await reply(PLANETS[k] ? `🪐 ${PLANETS[k]}` : `🪐 Pilih planet: *${Object.keys(PLANETS).join(", ")}*`);
        return true;
      }

      case "kucing": {
        const d = await fetchJson("https://api.thecatapi.com/v1/images/search");
        const buf = Buffer.from(await (await fetch(d[0].url)).arrayBuffer());
        await sock.sendMessage(jid, { image: buf, caption: "🐱 Meow!" }, { quoted: msg });
        return true;
      }

      case "anjing": {
        const d = await fetchJson("https://dog.ceo/api/breeds/image/random");
        const buf = Buffer.from(await (await fetch(d.message)).arrayBuffer());
        await sock.sendMessage(jid, { image: buf, caption: "🐶 Woof!" }, { quoted: msg });
        return true;
      }

      case "kurs": {
        const base = (args[0] || "USD").toUpperCase();
        const amt = parseFloat(args[1]) || 1;
        const d = await fetchJson(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`);
        if (!d.rates?.IDR) return await reply("❌ Kode mata uang tidak valid. Contoh: *.kurs USD 100*"), true;
        const idr = (amt * d.rates.IDR).toLocaleString("id-ID", { maximumFractionDigits: 0 });
        await reply(`💱 *KURS ${amt} ${base} → IDR:*\n💰 *Rp ${idr}*`);
        return true;
      }

      case "crypto": {
        const coin = (args[0] || "bitcoin").toLowerCase();
        const d = await fetchJson(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coin)}&vs_currencies=idr,usd&include_24hr_change=true`);
        const c = d[coin];
        if (!c) return await reply("🪙 Contoh: *.crypto bitcoin*, *.crypto ethereum*, *.crypto solana*"), true;
        await reply(`🪙 *${coin.toUpperCase()}*\n• IDR: *Rp ${Number(c.idr).toLocaleString("id-ID")}*\n• USD: *$${Number(c.usd).toLocaleString("en-US")}*\n• 24j: ${Number(c.usd_24h_change || 0).toFixed(2)}%`);
        return true;
      }

      case "topcrypto": {
        const d = await fetchJson("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=10&page=1");
        const list = d.map((c, i) => `${i + 1}. *${c.name}* (${c.symbol.toUpperCase()}) — $${Number(c.current_price).toLocaleString("en-US")}`).join("\n");
        await reply(`📈 *TOP 10 CRYPTO MARKET CAP*\n\n${list}`);
        return true;
      }

      case "github": {
        if (!args[0]) return await reply("🐙 Contoh: *.github torvalds*"), true;
        const d = await fetchJson(`https://api.github.com/users/${encodeURIComponent(args[0])}`);
        await reply(`🐙 *GITHUB: ${d.login}*\n• Nama: ${d.name || "-"}\n• Bio: ${d.bio || "-"}\n• Repo: *${d.public_repos}* | Followers: *${d.followers}*\n• URL: ${d.html_url}`);
        return true;
      }

      case "npm": {
        if (!args[0]) return await reply("📦 Contoh: *.npm axios*"), true;
        const d = await fetchJson(`https://registry.npmjs.org/${encodeURIComponent(args[0])}/latest`);
        await reply(`📦 *NPM: ${d.name}@${d.version}*\n• Deskripsi: ${d.description || "-"}\n• Lisensi: ${d.license || "-"}`);
        return true;
      }

      case "pypi": {
        if (!args[0]) return await reply("🐍 Contoh: *.pypi requests*"), true;
        const d = await fetchJson(`https://pypi.org/pypi/${encodeURIComponent(args[0])}/json`);
        await reply(`🐍 *PyPI: ${d.info?.name} ${d.info?.version}*\n• Ringkasan: ${d.info?.summary || "-"}\n• Lisensi: ${d.info?.license || "-"}`);
        return true;
      }

      case "resep":
      case "minuman": {
        if (!text) return await reply(`🍳 Contoh: *.${cmd} ${cmd === "resep" ? "chicken" : "mojito"}*`), true;
        const base = cmd === "resep" ? "https://www.themealdb.com/api/json/v1/1/search.php?s=" : "https://www.thecocktaildb.com/api/json/v1/1/search.php?s=";
        const d = await fetchJson(base + encodeURIComponent(text));
        const item = (d.meals || d.drinks)?.[0];
        if (!item) return await reply("❌ Resep tidak ditemukan."), true;
        const name = item.strMeal || item.strDrink;
        await reply(`🍽️ *RESEP: ${name}*\n• Kategori: ${item.strCategory || "-"}\n\n📝 *Cara Membuat:*\n${(item.strInstructions || "").slice(0, 900)}`);
        return true;
      }

      case "cekdomain": {
        if (!args[0]) return await reply("🌐 Contoh: *.cekdomain google.com*"), true;
        const d = await fetchJson(`https://rdap.org/domain/${encodeURIComponent(args[0])}`);
        await reply(`🌐 *RDAP DOMAIN: ${d.ldhName || args[0]}*\n• Status: ${(d.status || []).join(", ") || "-"}\n• Handle: ${d.handle || "-"}`);
        return true;
      }

      case "cekipinfo": {
        if (!args[0]) return await reply("📡 Contoh: *.cekipinfo 8.8.8.8*"), true;
        const d = await fetchJson(`http://ip-api.com/json/${encodeURIComponent(args[0])}`);
        if (d.status !== "success") return await reply("❌ IP tidak valid."), true;
        await reply(`📡 *IP INFO: ${d.query}*\n• Negara: ${d.country} (${d.city})\n• ISP: ${d.isp}\n• Org: ${d.org}\n• Timezone: ${d.timezone}`);
        return true;
      }
    }
  } catch (e) {
    await reply(`⚠️ Gagal mengambil data (${e.message}).`);
    return true;
  }

  return false;
}
