import crypto from "node:crypto";

export const GAMES50_MENU_ITEMS = [
  { cmd: ".tebakemoji", desc: "Tebak kata/benda dari kombinasi emoji" },
  { cmd: ".tebakbendera", desc: "Tebak nama negara dari emoji bendera" },
  { cmd: ".tebakangka [maks]", desc: "Tebak angka rahasia 1–100" },
  { cmd: ".caklontong", desc: "Tebak-tebakan logika ala Cak Lontong" },
  { cmd: ".siapakahaku", desc: "Tebak objek dari petunjuk" },
  { cmd: ".tebaklirik", desc: "Lanjutkan potongan lirik lagu populer" },
  { cmd: ".tebakkalimat", desc: "Susun kata acak jadi kalimat benar" },
  { cmd: ".asahotak", desc: "Pertanyaan asah otak seru" },
  { cmd: ".tekateki", desc: "Teka-teki klasik Indonesia" },
  { cmd: ".nyerah", desc: "Menyerah & lihat jawaban game aktif" },
  { cmd: ".slot", desc: "Putar mesin slot 3 gulungan" },
  { cmd: ".gacha", desc: "Gacha item langka (SSR/SR/R)" },
  { cmd: ".blackjack", desc: "Main kartu 21 vs Dealer" },
  { cmd: ".roulette <merah|hitam>", desc: "Putar roda roulette keberuntungan" },
  { cmd: ".taruhan <1-6>", desc: "Tebak angka dadu yang keluar" },
  { cmd: ".hompimpa", desc: "Hompimpa alaihum gambreng" },
  { cmd: ".bingo", desc: "Buat kartu Bingo 5x5 acak" },
  { cmd: ".tictactoe", desc: "Main papan Tic-Tac-Toe acak" },
  { cmd: ".russian", desc: "Russian Roulette 6 peluru" },
  { cmd: ".mancing", desc: "Mancing ikan & harta karun" },
  { cmd: ".berburu", desc: "Berburu hewan di hutan" },
  { cmd: ".nambang", desc: "Menambang emas & berlian" },
  { cmd: ".adventure", desc: "Petualangan RPG acak" },
  { cmd: ".duel <nama>", desc: "Simulasi duel serangan antar player" },
  { cmd: ".spin", desc: "Putar roda hadiah keberuntungan" },
  { cmd: ".rate <hal>", desc: "Beri rating 0–100% secara acak" },
  { cmd: ".jodoh <n1> & <n2>", desc: "Cek kecocokan pasangan" },
  { cmd: ".cekcantik <nama>", desc: "Meteran kecantikan (%)" },
  { cmd: ".cekganteng <nama>", desc: "Meteran ketampanan (%)" },
  { cmd: ".cekpintar <nama>", desc: "Cek skor IQ acak" },
  { cmd: ".cekgabut <nama>", desc: "Cek tingkat kegabutan" },
  { cmd: ".cekwibu <nama>", desc: "Cek persentase tingkat wibu" },
  { cmd: ".cekbucin <nama>", desc: "Cek tingkat kebucinan" },
  { cmd: ".sifat <nama>", desc: "Ramalan sifat & karakter" },
  { cmd: ".nasib <nama>", desc: "Ramalan nasib hari ini" },
  { cmd: ".truth", desc: "Pertanyaan Truth jujur" },
  { cmd: ".dare", desc: "Tantangan Dare seru" },
  { cmd: ".pantun", desc: "Pantun jenaka acak" },
  { cmd: ".gombal", desc: "Gombalan maut acak" },
  { cmd: ".bucin", desc: "Quotes bucin puitis" },
  { cmd: ".roast <nama>", desc: "Roasting ringan & lucu" },
  { cmd: ".puji <nama>", desc: "Pujian penyemangat" },
  { cmd: ".katabijak", desc: "Kata bijak & motivasi" },
  { cmd: ".faktaunik", desc: "Fakta unik dunia" },
  { cmd: ".darkjoke", desc: "Jokes gelap ringan" },
  { cmd: ".receh", desc: "Jokes bapak-bapak / receh" },
  { cmd: ".pickupline", desc: "Pickup line keren" },
  { cmd: ".ship <n1> & <n2>", desc: "Jodohkan dua orang di grup" },
  { cmd: ".apakah <tanya>", desc: "Kerang ajaib Ya / Tidak" },
  { cmd: ".kapan <tanya>", desc: "Ramalan waktu kejadian" },
];

const sessions = new Map();
const pick = (arr) => arr[crypto.randomInt(0, arr.length)];
const pct = () => crypto.randomInt(1, 101);

const QUIZZES = {
  tebakemoji: [
    ["🌧️🌈", "pelangi"], ["🕷️👨", "spiderman"], ["🦇👨", "batman"], ["🍍🏠", "spongebob"],
    ["❄️👸", "elsa"], ["🦁👑", "lion king"], ["🚀🌙", "astronot"], ["☕💻", "programmer"],
    ["🔥⛰️", "gunung berapi"], ["🎧🎶", "musik"],
  ],
  tebakbendera: [
    ["🇮🇩", "indonesia"], ["🇯🇵", "jepang"], ["🇰🇷", "korea selatan"], ["🇸🇦", "arab saudi"],
    ["🇵🇸", "palestina"], ["🇺🇸", "amerika serikat"], ["🇬🇧", "inggris"], ["🇧🇷", "brasil"],
    ["🇩🇪", "jerman"], ["🇫🇷", "prancis"], ["🇲🇾", "malaysia"], ["🇹🇭", "thailand"],
  ],
  caklontong: [
    ["Kenapa pohon kelapa di depan rumah harus ditebang?", "menghalangi jalan"],
    ["Hewan apa yang paling pendiam?", "semut"],
    ["Apa yang selalu naik tapi tidak pernah turun?", "umur"],
    ["Benda apa yang kalau dipotong malah semakin tinggi?", "celana"],
    ["Kenapa air laut asin?", "ikanya berkeringat"],
  ],
  siapakahaku: [
    ["Aku punya jarum tapi tidak bisa menjahit, dan selalu menunjuk waktu.", "jam"],
    ["Aku punya banyak gigi tapi tidak bisa menggigit.", "sisir"],
    ["Semakin aku diisi, semakin ringan beratku.", "balon"],
    ["Aku selalu basah saat mengeringkan orang lain.", "handuk"],
    ["Aku punya kota tanpa rumah, hutan tanpa pohon, air tanpa ikan.", "peta"],
  ],
  tebaklirik: [
    ["Bintang kecil di langit yang ...", "tinggi"],
    ["Balonku ada lima, rupa-rupa ...", "warnanya"],
    ["Satu satu aku sayang ...", "ibu"],
    ["Lihat kebunku penuh dengan ...", "bunga"],
    ["Pelangi-pelangi alangkah ...", "indahmu"],
  ],
  asahotak: [
    ["Ada 5 burung di ranting, 1 ditembak pemburu. Berapa sisa burung di ranting?", "0"],
    ["Bulan apa yang hanya memiliki 28 hari?", "semua bulan"],
    ["Jika butuh 5 menit merebus 1 telur, berapa menit merebus 5 telur sekaligus?", "5"],
    ["Apa huruf keempat dalam abjad?", "d"],
  ],
  tekateki: [
    ["Masuk putih keluar kuning, apakah itu?", "telur"],
    ["Kecil hijau kalau disentuh langsung menggulung, apakah itu?", "putri malu"],
    ["Punya leher tapi tidak punya kepala?", "botol"],
    ["Selalu datang tapi tidak pernah tiba?", "besok"],
  ],
};

export async function checkGames50Answer(jid, sender, rawBody, send) {
  const g = sessions.get(jid);
  if (!g) return false;
  const ans = rawBody.trim().toLowerCase();
  if (!ans) return false;
  if (g.type === "angka") {
    const num = parseInt(ans, 10);
    if (isNaN(num)) return false;
    g.tries++;
    if (num === g.answer) {
      sessions.delete(jid);
      await send({ text: `🎉 *TEPAT!* @${sender.split("@")[0]} menebak angka *${g.answer}* dalam ${g.tries} percobaan!`, mentions: [sender] });
      return true;
    }
    await send({ text: num < g.answer ? `⬆️ Angka rahasia *lebih besar* dari ${num}!` : `⬇️ Angka rahasia *lebih kecil* dari ${num}!` });
    return true;
  }
  if (ans === String(g.answer).toLowerCase()) {
    sessions.delete(jid);
    await send({ text: `🎉 *BENAR!* Jawaban dari @${sender.split("@")[0]}: *${g.answer}*`, mentions: [sender] });
    return true;
  }
  return false;
}

export async function handleGames50Command({ cmd, text, jid, pushName, send, reply, config }) {
  if (QUIZZES[cmd]) {
    const [q, a] = pick(QUIZZES[cmd]);
    sessions.set(jid, { type: cmd, answer: a });
    await reply(`🎮 *${cmd.toUpperCase()}*\n\n❓ ${q}\n\n_Ketik langsung jawabannya di chat atau *${config.prefix}nyerah*_`);
    return true;
  }
  if (cmd === "tebakangka") {
    const maks = Math.max(10, Math.min(1000, parseInt(text, 10) || 100));
    const ans = crypto.randomInt(1, maks + 1);
    sessions.set(jid, { type: "angka", answer: ans, tries: 0 });
    await reply(`🔢 *TEBAK ANGKA (1–${maks})*\nKirim tebakan angka kamu langsung di chat!`);
    return true;
  }
  if (cmd === "tebakkalimat") {
    const sents = ["aku suka ngoding bot whatsapp", "makan nasi goreng pakai telur", "belajar javascript di termux seru"];
    const target = pick(sents);
    const shuffled = target.split(" ").sort(() => Math.random() - 0.5).join(" / ");
    sessions.set(jid, { type: "kalimat", answer: target });
    await reply(`🧩 *SUSUN KALIMAT:*\n\`${shuffled}\`\n\n_Ketik kalimat yang benar di chat!_`);
    return true;
  }
  if (cmd === "nyerah") {
    const g = sessions.get(jid);
    if (!g) { await reply("ℹ️ Tidak ada game aktif di chat ini."); return true; }
    sessions.delete(jid);
    await reply(`🏳️ *Menyerah!* Jawaban yang benar adalah: *${g.answer}*`);
    return true;
  }

  if (cmd === "slot") {
    const sym = ["🍒", "🍋", "🔔", "💎", "7️⃣"];
    const a = pick(sym), b = pick(sym), c = pick(sym);
    const win = a === b && b === c ? "🎉 *JACKPOT MEGA!*" : (a === b || b === c || a === c ? "✨ *Lumayan, 2 sama!*" : "💀 *Coba lagi!*");
    await reply(`🎰 *MESIN SLOT*\n\n[ ${a} | ${b} | ${c} ]\n\n${win}`);
    return true;
  }
  if (cmd === "gacha") {
    const roll = crypto.randomInt(1, 101);
    const res = roll <= 5 ? "🌟 *[SSR]* Pedang Naga Emas" : roll <= 25 ? "💜 *[SR]* Armor Bayangan" : roll <= 60 ? "💙 *[R]* Ramuan Penyembuh" : "⚪ *[Common]* Kayu Bakar";
    await reply(`🎁 *Hasil Gacha:*\n${res}`);
    return true;
  }
  if (cmd === "blackjack") {
    const p = crypto.randomInt(12, 22), d = crypto.randomInt(14, 23);
    const msg = d > 21 || p > d ? "🎉 *KAMU MENANG!*" : p === d ? "🤝 *SERI!*" : "💀 *DEALER MENANG!*";
    await reply(`🃏 *BLACKJACK*\n👤 Kamu: *${p}*\n🤖 Dealer: *${d > 21 ? `${d} (Bust)` : d}*\n\n${msg}`);
    return true;
  }
  if (cmd === "roulette") {
    const bet = text.toLowerCase() || "merah";
    const num = crypto.randomInt(0, 37);
    const col = num === 0 ? "hijau" : (num % 2 === 0 ? "hitam" : "merah");
    const win = bet === col || bet === String(num);
    await reply(`🎡 *ROULETTE*\nAngka keluar: *${num}* (${col})\nTaruhanmu: *${bet}*\n\n${win ? "🎉 *MENANG!*" : "💀 *KALAH!*"}`);
    return true;
  }
  if (cmd === "taruhan") {
    const bet = parseInt(text, 10);
    if (!bet || bet < 1 || bet > 6) { await reply(`🎲 Pilih angka 1–6: *${config.prefix}taruhan 4*`); return true; }
    const dadu = crypto.randomInt(1, 7);
    await reply(`🎲 Dadu keluar: *${dadu}*\n${bet === dadu ? "🎉 *TEPAT! Kamu menang!*" : "💀 *Belum beruntung!*"}`);
    return true;
  }
  if (cmd === "hompimpa") { await reply(`🖐️ *HOMPIMPA!* -> *${pick(["Putih ✋", "Hitam 🤚"])}*`); return true; }
  if (cmd === "bingo") {
    const rows = Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => String(crypto.randomInt(1, 76)).padStart(2, "0")).join(" "));
    await reply(`🅱️ *KARTU BINGO*\n\`\`\`\n${rows.join("\n")}\n\`\`\``);
    return true;
  }
  if (cmd === "tictactoe") {
    const c = () => pick(["❌", "⭕", "⬜"]);
    await reply(`❌⭕ *TIC TAC TOE*\n${c()}${c()}${c()}\n${c()}${c()}${c()}\n${c()}${c()}${c()}`);
    return true;
  }
  if (cmd === "russian") {
    const dor = crypto.randomInt(1, 7) === 1;
    await reply(dor ? "💥 *DOR!!* Kamu kena peluru!" : "😮‍💨 *KLIK!* Masih selamat!");
    return true;
  }
  if (cmd === "mancing") { await reply(`🎣 *Mancing:* Kamu dapat *${pick(["🐟 Ikan Lele", "🐠 Ikan Koi", "🦈 Hiu Putih!", "🥾 Sepatu Boot Bolong", "💎 Peti Harta!"])}*!`); return true; }
  if (cmd === "berburu") { await reply(`🏹 *Berburu:* Kamu menangkap *${pick(["🐇 Kelinci", "🦌 Rusa", "🐗 Babi Hutan", "🦅 Elang", "💨 Angin kosong"])}*!`); return true; }
  if (cmd === "nambang") { await reply(`⛏️ *Menambang:* Kamu menemukan *${pick(["🪨 Batu Biasa", "🪙 Bijih Besi", "🥇 Emas Murni", "💎 Berlian Langka!"])}*!`); return true; }
  if (cmd === "adventure") { await reply(`🗺️ *Petualangan:* ${pick(["Menemukan gua rahasia berisi 500 koin!", "Diserang Goblin tapi berhasil kabur!", "Bertemu pedagang misterius dan dapat ramuan!"])}`); return true; }
  if (cmd === "duel") {
    const target = text || "Bot";
    const dmg = crypto.randomInt(15, 95);
    await reply(`⚔️ *${pushName}* menyerang *${target}* dengan *${dmg} DMG*! ${dmg >= 70 ? "💥 CRITICAL HIT!" : ""}`);
    return true;
  }
  if (cmd === "spin") { await reply(`🎡 *Lucky Spin:* Kamu dapat *${pick(["100 Koin", "Zonk 😅", "500 XP", "Tiket Gacha", "Jackpot 1000 Koin!"])}*`); return true; }

  if (cmd === "rate") { await reply(`⭐ Rating untuk *${text || "kamu"}*: *${pct()}%*`); return true; }
  if (cmd === "jodoh" || cmd === "ship") {
    const parts = text.split(/&|,|\bdan\b/i).map((s) => s.trim()).filter(Boolean);
    const a = parts[0] || pushName, b = parts[1] || "Dia";
    const p = pct();
    await reply(`💘 *Kecocokan ${a} ❤️ ${b}:* *${p}%*\n${p >= 80 ? "💍 Cocok banget, langsung halalin!" : p >= 50 ? "😊 Lumayan nyambung!" : "💔 Kayak minyak sama air!"}`);
    return true;
  }
  if (cmd === "cekcantik") { await reply(`🌸 Tingkat kecantikan *${text || pushName}*: *${pct()}%*`); return true; }
  if (cmd === "cekganteng") { await reply(`😎 Tingkat ketampanan *${text || pushName}*: *${pct()}%*`); return true; }
  if (cmd === "cekpintar") { await reply(`🧠 Skor IQ *${text || pushName}*: *${crypto.randomInt(85, 165)}*`); return true; }
  if (cmd === "cekgabut") { await reply(`🥱 Tingkat kegabutan *${text || pushName}*: *${pct()}%*`); return true; }
  if (cmd === "cekwibu") { await reply(`🎌 Tingkat wibu *${text || pushName}*: *${pct()}%*`); return true; }
  if (cmd === "cekbucin") { await reply(`🥺 Tingkat kebucinan *${text || pushName}*: *${pct()}%*`); return true; }
  if (cmd === "sifat") { await reply(`🔮 Sifat *${text || pushName}*: *${pick(["Penyabar tapi keras kepala", "Kreatif dan suka begadang", "Setia dan humoris", "Ambisius tapi mageran"])}*`); return true; }
  if (cmd === "nasib") { await reply(`🍀 Nasib *${text || pushName}* hari ini: *${pick(["Rezeki nomplok menanti!", "Waktunya istirahat sejenak", "Ada kabar baik sore nanti", "Fokus pada tujuanmu!"])}*`); return true; }
  if (cmd === "truth") { await reply(`😳 *TRUTH:* ${pick(["Siapa orang terakhir yang kamu kepoin?", "Pernah bohong ke guru/bos? Ceritakan!", "Hal paling memalukan yang pernah kamu lakukan?"])}`); return true; }
  if (cmd === "dare") { await reply(`🔥 *DARE:* ${pick(["Kirim voice note nyanyi 5 detik!", "Ganti status WA jadi 'Aku lagi gabut' 1 jam!", "Tag 1 orang di grup dan bilang 'makasih ya'!"])}`); return true; }
  if (cmd === "pantun") { await reply(`🎭 *Pantun:*\n${pick(["Jalan-jalan ke Kota Baru,\nJangan lupa membeli duku.\nKalau kamu merasa ragu,\nSenyum saja lihat diriku.", "Pergi ke pasar beli terasi,\nPulangnya mampir ke rumah Budi.\nJangan lupa minum kopi,\nBiar ngoding makin menjadi!"])}`); return true; }
  if (cmd === "gombal") { await reply(`🌹 ${pick(["Kamu tahu beda kamu sama WiFi? WiFi nyari sinyal, kalau kamu nyari perhatianku.", "Aku nggak butuh kompas, soalnya arah hidupku selalu ke kamu."])}`); return true; }
  if (cmd === "bucin") { await reply(`💌 _"${pick(["Jarak cuma angka, rindu itu nyata.", "Di antara miliaran pesan, cuma chat kamu yang ditunggu."])}"_`); return true; }
  if (cmd === "roast") { await reply(`🔥 *Roast ${text || pushName}:* ${pick(["Katanya mau tidur cepat, tapi jam 2 pagi masih scroll HP.", "Semangat kerjanya cuma pas tanggal muda doang!"])}`); return true; }
  if (cmd === "puji") { await reply(`🌟 *Untuk ${text || pushName}:* ${pick(["Kamu keren banget hari ini, terus melangkah!", "Kerja kerasmu pasti membuahkan hasil terbaik!"])}`); return true; }
  if (cmd === "katabijak") { await reply(`📜 _"${pick(["Mulai saja dulu, sempurna itu belakangan.", "Konsistensi mengalahkan bakat saat bakat tidak konsisten."])}"_`); return true; }
  if (cmd === "faktaunik") { await reply(`💡 *Fakta Unik:* ${pick(["Madu alami tidak pernah basi bahkan setelah ribuan tahun.", "Gurita memiliki tiga jantung dan darah berwarna biru."])}`); return true; }
  if (cmd === "darkjoke") { await reply(`🌑 ${pick(["Kenapa zombie tidak makan badut? Karena rasanya lucu.", "Dokter bilang aku butuh kacamata, padahal aku cuma kurang melihat masa depan."])}`); return true; }
  if (cmd === "receh") { await reply(`🤣 ${pick(["Ikan apa yang suka berhenti? Ikan pause.", "Gajah apa yang belalainya pendek? Gajah pesek."])}`); return true; }
  if (cmd === "pickupline") { await reply(`💬 _"${pick(["Are you a Wi-Fi hotspot? Because I feel a connection.", "Are you made of copper and tellurium? Because you're Cu-Te."])}"_`); return true; }
  if (cmd === "apakah") { await reply(`🐚 *Kerang Ajaib:* ${pick(["Ya, pasti!", "Tidak.", "Mungkin saja...", "Coba tanya lagi nanti."])}`); return true; }
  if (cmd === "kapan") { await reply(`⏳ *Ramalan Waktu:* ${pick(["Besok pagi!", "3 hari lagi.", "Bulan depan.", "Tahun depan kalau sempat 😄"])}`); return true; }

  return false;
}
