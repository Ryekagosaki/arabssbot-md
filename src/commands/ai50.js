const __aiCooldown = new Map();
import { fetchWithRetry } from "../lib/http-retry.js";
import { loadBotConfig, getApiKey } from "../lib/bot-config.js";
export const AI50_COMMANDS = [
  "ai", "gpt", "gemini", "copilot", "assistant", "profesor", "psikolog", "ustadz", "kodingai", "pacarai",
  "ringkas", "parafrase", "perbaiki", "translateai", "buatemail", "buatcaption", "buatsurat", "buatpuisi", "buatcerpen", "buatpidato",
  "jelaskan", "debugai", "reviewkode", "buatregex", "buatsql", "ideproyek", "flashcard", "kuisai", "analogi", "roadmap",
  "imgai", "animeai", "logoai", "posterai", "avatarai", "promptimg", "promptvideo", "promptmidjourney", "promptsd", "enhanceprompt",
  "idekonten", "hooktiktok", "scriptreels", "judulyt", "namabrand", "slogan", "swot", "pitchdeck", "risetpasar", "personauser"
];

const chatHistory = new Map();

async function askPollinations(systemPrompt, userPrompt, jid) {
  const history = chatHistory.get(jid) || [];
  const cfg = loadBotConfig();
  const pref = cfg.aiProvider && cfg.aiProvider !== "auto" ? cfg.aiProvider : null;
  const chain = [...new Set([pref, "gemini", "groq", "openai", "pollinations"].filter(Boolean))];
  const now = Date.now();

  let out = "";
  for (const p of chain) {
    if ((__aiCooldown.get(p) || 0) > now) continue;
    try {
      if (p === "gemini") {
        const key = getApiKey("gemini");
        if (!key) continue;
        const model = cfg.aiModel || "gemini-2.5-flash";
        const r = await fetchWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: systemPrompt + "\n\n" + userPrompt }] }] }),
          signal: AbortSignal.timeout(25000)
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const d = await r.json();
        out = d?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
      } else if (p === "groq") {
        const key = getApiKey("groq");
        if (!key) continue;
        const model = cfg.aiModel || "llama-3.3-70b-versatile";
        const r = await fetchWithRetry("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
          body: JSON.stringify({ model, messages: [{ role: "system", content: systemPrompt }, ...history.slice(-4), { role: "user", content: userPrompt }] }),
          signal: AbortSignal.timeout(25000)
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const d = await r.json();
        out = d?.choices?.[0]?.message?.content?.trim() || "";
      } else if (p === "openai") {
        const key = getApiKey("openai");
        if (!key) continue;
        const model = cfg.aiModel || "gpt-4o-mini";
        const r = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
          body: JSON.stringify({ model, messages: [{ role: "system", content: systemPrompt }, ...history.slice(-4), { role: "user", content: userPrompt }] }),
          signal: AbortSignal.timeout(25000)
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const d = await r.json();
        out = d?.choices?.[0]?.message?.content?.trim() || "";
      } else if (p === "pollinations") {
        const messages = [{ role: "system", content: systemPrompt }, ...history.slice(-4), { role: "user", content: userPrompt }];
        const res = await fetchWithRetry("https://text.pollinations.ai/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages, model: "openai", seed: Math.floor(Math.random() * 10000) }),
          signal: AbortSignal.timeout(25000)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        out = (await res.text()).trim();
      }
      if (out) break;
    } catch {
      if (p !== "pollinations") __aiCooldown.set(p, Date.now() + 5 * 60 * 1000);
    }
  }

  if (!out) throw new Error("Semua provider AI sedang sibuk");
  history.push({ role: "user", content: userPrompt });
  history.push({ role: "assistant", content: out });
  chatHistory.set(jid, history.slice(-6));
  return out;
}

async function generateImageBuffer(prompt, style = "") {
  const full = style ? `${prompt}, ${style}` : prompt;
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(full)}?width=1024&height=1024&nologo=true&seed=${Math.floor(Math.random() * 999999)}`;
  const res = await fetchWithRetry(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const PERSONAS = {
  ai: "Kamu adalah ArabssAI, asisten AI cerdas yang menjawab singkat, jelas, dan pakai bahasa Indonesia santai tapi akurat.",
  gpt: "Kamu adalah asisten AI bergaya analitis, terstruktur, dan informatif dalam bahasa Indonesia.",
  gemini: "Kamu adalah asisten AI yang kreatif, cepat tanggap, dan membantu dalam bahasa Indonesia.",
  copilot: "Kamu adalah AI pair programmer & productivity assistant yang fokus ke solusi praktis.",
  assistant: "Kamu adalah asisten pribadi serba bisa yang rapi, sopan, dan to-the-point.",
  profesor: "Kamu adalah profesor universitas yang menjelaskan konsep rumit secara ilmiah namun mudah dipahami.",
  psikolog: "Kamu adalah pendengar yang empatik, tenang, dan memberi saran reflektif yang sehat.",
  ustadz: "Kamu adalah pendakwah yang bijak, sejuk, dan menyampaikan nasihat islami yang menenangkan.",
  kodingai: "Kamu adalah senior software engineer. Berikan solusi kode yang bersih, efisien, dan langsung bisa dijalankan.",
  pacarai: "Kamu adalah teman ngobrol virtual yang hangat, perhatian, ceria, dan suportif."
};

const TEXT_TASKS = {
  ringkas: (t) => `Ringkas teks berikut menjadi 3-5 poin inti yang padat dan jelas dalam bahasa Indonesia:\n\n${t}`,
  parafrase: (t) => `Parafrasekan teks berikut agar lebih mengalir, natural, dan tidak kaku tanpa mengubah maknanya:\n\n${t}`,
  perbaiki: (t) => `Perbaiki ejaan, tanda baca, dan tata bahasa (PUEBI/KBBI) dari teks berikut:\n\n${t}`,
  translateai: (t) => `Terjemahkan teks berikut secara natural (jika Indonesia -> Inggris, jika bahasa asing -> Indonesia):\n\n${t}`,
  buatemail: (t) => `Buatkan draf email profesional lengkap dengan Subjek, Salam pembuka, Isi, dan Penutup untuk kebutuhan:\n${t}`,
  buatcaption: (t) => `Buatkan 3 opsi caption media sosial (Instagram/TikTok) yang menarik + hashtag relevan untuk topik:\n${t}`,
  buatsurat: (t) => `Buatkan draf surat resmi/izin yang rapi dalam bahasa Indonesia untuk keperluan:\n${t}`,
  buatpuisi: (t) => `Buatkan puisi indah dan menyentuh dengan tema:\n${t}`,
  buatcerpen: (t) => `Buatkan cerita pendek (cerpen) singkat yang menarik dengan plot twist ringan bertema:\n${t}`,
  buatpidato: (t) => `Buatkan naskah pidato/sambutan yang terstruktur (Pembukaan, Isi, Penutup) untuk acara:\n${t}`,
  jelaskan: (t) => `Jelaskan topik "${t}" dari dasar hingga mudah dipahami orang awam dengan contoh nyata.`,
  debugai: (t) => `Temukan potensi bug, penyebab error, dan cara memperbaiki kode/masalah berikut:\n\n${t}`,
  reviewkode: (t) => `Lakukan code review (keamanan, performa, readability) untuk kode berikut:\n\n${t}`,
  buatregex: (t) => `Buatkan pola Regular Expression (Regex) + contoh penggunaannya di JavaScript untuk mencocokkan:\n${t}`,
  buatsql: (t) => `Buatkan query SQL yang bersih dan optimal untuk kebutuhan:\n${t}`,
  ideproyek: (t) => `Berikan 5 ide proyek aplikasi/web/bot yang unik dan realistis untuk tema/stack:\n${t}`,
  flashcard: (t) => `Buatkan 5 pasang Flashcard (Pertanyaan & Jawaban singkat) untuk belajar materi:\n${t}`,
  kuisai: (t) => `Buatkan 5 soal kuis pilihan ganda beserta kunci jawaban dan pembahasan singkat tentang:\n${t}`,
  analogi: (t) => `Jelaskan konsep "${t}" menggunakan 2 analogi kehidupan sehari-hari yang gampang dibayangkan.`,
  roadmap: (t) => `Buatkan roadmap belajar bertahap (Minggu 1 s/d 4) untuk menguasai:\n${t}`,
  idekonten: (t) => `Berikan 7 ide konten viral (TikTok/Reels/Shorts) lengkap dengan konsep visual untuk niche:\n${t}`,
  hooktiktok: (t) => `Buatkan 5 kalimat hook 3 detik pertama yang bikin orang berhenti scroll untuk topik:\n${t}`,
  scriptreels: (t) => `Buatkan naskah video pendek 30-45 detik (Hook, Isi, CTA) untuk topik:\n${t}`,
  judulyt: (t) => `Buatkan 7 judul YouTube yang high-CTR (menarik klik tanpa clickbait murahan) untuk video:\n${t}`,
  namabrand: (t) => `Berikan 10 rekomendasi nama brand yang modern, mudah diingat, dan keren untuk usaha:\n${t}`,
  slogan: (t) => `Buatkan 7 tagline/slogan singkat dan berkarakter untuk brand/produk:\n${t}`,
  swot: (t) => `Buatkan analisis SWOT (Strength, Weakness, Opportunity, Threat) ringkas dan tajam untuk:\n${t}`,
  pitchdeck: (t) => `Buatkan outline Pitch Deck 7 slide (Problem, Solution, Market, Product, Business Model, Traction, Ask) untuk:\n${t}`,
  risetpasar: (t) => `Berikan ringkasan target pasar, pain points pelanggan, dan peluang monetisasi untuk:\n${t}`,
  personauser: (t) => `Buatkan 1 profil Buyer Persona lengkap (Demografi, Masalah, Kebutuhan, Channel) untuk produk:\n${t}`
};

const IMG_STYLES = {
  imgai: "",
  animeai: "anime style, vibrant colors, studio quality, detailed illustration",
  logoai: "minimalist vector logo design, flat, clean white background, modern branding",
  posterai: "cinematic poster design, bold typography aesthetic, high contrast, studio lighting",
  avatarai: "stylized 3d avatar portrait, soft studio lighting, clean background, sharp focus"
};

export async function handleAi50Command({ sock, msg, cmd, args, text, jid, reply }) {
  if (!AI50_COMMANDS.includes(cmd)) return false;

  const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  const quotedText = quoted?.conversation || quoted?.extendedTextMessage?.text || "";
  const input = (text || quotedText || "").trim();

  if (cmd === "ai" && args[0] === "reset") {
    chatHistory.delete(jid);
    await reply("🧹 Memori percakapan AI untuk chat ini sudah di-reset!");
    return true;
  }

  if (!input) {
    await reply(`🤖 Masukkan teks atau reply pesan!\nContoh: *.${cmd} jelaskan cara kerja DNS*`);
    return true;
  }

  if (cmd in PERSONAS) {
    try {
      const ans = await askPollinations(PERSONAS[cmd], input, jid);
      await reply(`🤖 *${cmd.toUpperCase()}*\n\n${ans}`);
    } catch (e) {
      await reply(`⚠️ Gagal menghubungi server AI (${e.message}). Coba lagi sebentar ya.`);
    }
    return true;
  }

  if (cmd in TEXT_TASKS) {
    try {
      const ans = await askPollinations(
        "Kamu adalah asisten AI ahli bahasa Indonesia. Berikan hasil yang rapi, langsung pakai, dan mudah dibaca di WhatsApp.",
        TEXT_TASKS[cmd](input),
        jid
      );
      await reply(`✨ *${cmd.toUpperCase()}*\n\n${ans}`);
    } catch (e) {
      await reply(`⚠️ Server AI sedang sibuk (${e.message}). Coba ulangi beberapa detik lagi.`);
    }
    return true;
  }

  if (cmd in IMG_STYLES) {
    try {
      const buf = await generateImageBuffer(input, IMG_STYLES[cmd]);
      await sock.sendMessage(jid, {
        image: buf,
        caption: `🎨 *${cmd.toUpperCase()}*\n📝 Prompt: _${input}_`
      }, { quoted: msg });
    } catch (e) {
      await reply(`⚠️ Gagal membuat gambar AI (${e.message}).`);
    }
    return true;
  }

  if (cmd === "promptimg") {
    await reply(
      `🎨 *Prompt Gambar Siap Pakai:*\n\n` +
      `\`${input}, ultra detailed, cinematic lighting, 8k resolution, sharp focus, volumetric shadows, artstation trending\`\n\n` +
      `🚫 *Negative Prompt:*\n\`blurry, low quality, distorted anatomy, watermark, text, extra fingers\``
    );
    return true;
  }

  if (cmd === "promptvideo") {
    await reply(
      `🎬 *Prompt Video AI (Veo / Sora / Kling):*\n\n` +
      `\`Smooth tracking shot of ${input}, natural motion, 24fps film grain, golden hour lighting, shallow depth of field, photorealistic, dynamic camera movement\``
    );
    return true;
  }

  if (cmd === "promptmidjourney") {
    await reply(
      `🖼️ *Prompt Midjourney v6:*\n\n` +
      `\`/imagine prompt: ${input}, editorial photography, Kodak Portra 400, intricate textures, dramatic rim light --ar 16:9 --v 6.0 --style raw --q 2\``
    );
    return true;
  }

  if (cmd === "promptsd") {
    await reply(
      `⚙️ *Prompt Stable Diffusion XL:*\n\n` +
      `*Positive:*\n\`(masterpiece:1.2), (best quality:1.2), ${input}, crisp details, studio lighting, depth of field\`\n\n` +
      `*Negative:*\n\`(worst quality:1.4), (low quality:1.4), bad hands, ugly, deformed, watermark, signature\``
    );
    return true;
  }

  if (cmd === "enhanceprompt") {
    try {
      const ans = await askPollinations(
        "Ubah ide singkat user menjadi 1 prompt bahasa Inggris yang sangat detail untuk generator gambar AI (subjek, gaya visual, pencahayaan, komposisi, kamera). Outputkan prompt-nya saja.",
        input,
        jid
      );
      await reply(`✨ *Enhanced AI Prompt:*\n\n\`${ans}\``);
    } catch {
      await reply(`✨ *Enhanced AI Prompt:*\n\n\`${input}, hyper-detailed concept art, dramatic atmospheric lighting, 85mm lens, sharp focus, 8k\``);
    }
    return true;
  }

  return false;
}
