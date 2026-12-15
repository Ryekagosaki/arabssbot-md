import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const execFileAsync = promisify(execFile);

export const DOWNLOADER_MENU_ITEMS = [
  { cmd: ".ttmp4 <url>", desc: "Download video TikTok tanpa watermark" },
  { cmd: ".tthd <url>", desc: "Download video TikTok kualitas HD" },
  { cmd: ".ttmp3 <url>", desc: "Download audio/musik MP3 dari TikTok" },
  { cmd: ".ttslide <url>", desc: "Download foto slide/carousel TikTok" },
  { cmd: ".ttinfo <url>", desc: "Cek statistik & detail video TikTok" },
  { cmd: ".ttuser <username>", desc: "Ambil video terbaru dari akun TikTok" },
  { cmd: ".ttstalk <username>", desc: "Cek profil & followers akun TikTok" },
  { cmd: ".ttsearch <kata>", desc: "Cari & download video TikTok" },
  { cmd: ".ytmp4 <url>", desc: "Download video YouTube MP4" },
  { cmd: ".ytmp3 <url>", desc: "Download audio YouTube MP3" },
  { cmd: ".ytshort <url>", desc: "Download YouTube Shorts MP4" },
  { cmd: ".ytthumb <url>", desc: "Download thumbnail HD YouTube" },
  { cmd: ".ytinfo <url>", desc: "Cek judul & channel video YouTube" },
  { cmd: ".ytaudio <url>", desc: "Ekstrak audio dari link YouTube" },
  { cmd: ".ytdoc <url>", desc: "Download video YouTube sebagai dokumen" },
  { cmd: ".ig <url>", desc: "Download video/foto Instagram" },
  { cmd: ".igreels <url>", desc: "Download Instagram Reels HD" },
  { cmd: ".igfoto <url>", desc: "Download foto/carousel Instagram" },
  { cmd: ".igaudio <url>", desc: "Ekstrak audio dari Reels Instagram" },
  { cmd: ".igstory <url>", desc: "Download Instagram Story" },
  { cmd: ".igtv <url>", desc: "Download video panjang IGTV" },
  { cmd: ".fb <url>", desc: "Download video Facebook" },
  { cmd: ".fbhd <url>", desc: "Download video Facebook kualitas HD" },
  { cmd: ".fbreels <url>", desc: "Download Facebook Reels" },
  { cmd: ".threads <url>", desc: "Download video/foto Threads" },
  { cmd: ".threadsvid <url>", desc: "Download video Threads HD" },
  { cmd: ".twitter <url>", desc: "Download video/GIF dari X (Twitter)" },
  { cmd: ".ximg <url>", desc: "Download gambar dari post X (Twitter)" },
  { cmd: ".reddit <url>", desc: "Download media/video dari post Reddit" },
  { cmd: ".pinterest <url>", desc: "Download foto/video Pinterest" },
  { cmd: ".pinvid <url>", desc: "Download video Pinterest MP4" },
  { cmd: ".snackvideo <url>", desc: "Download video SnackVideo" },
  { cmd: ".likee <url>", desc: "Download video Likee" },
  { cmd: ".soundcloud <url>", desc: "Download lagu/audio SoundCloud" },
  { cmd: ".spotifydl <url>", desc: "Download/info lagu dari link Spotify" },
  { cmd: ".capcut <url>", desc: "Download template video CapCut tanpa watermark" },
  { cmd: ".bilibili <url>", desc: "Download video Bilibili / Bstation" },
  { cmd: ".dailymotion <url>", desc: "Download video Dailymotion" },
  { cmd: ".gitclone <user/repo>", desc: "Download repository GitHub jadi file ZIP" },
  { cmd: ".npmtgz <package>", desc: "Download source tarball (.tgz) package NPM" },
  { cmd: ".mediafire <url>", desc: "Download file langsung dari MediaFire" },
  { cmd: ".gdrive <url>", desc: "Konversi & download link publik Google Drive" },
  { cmd: ".sfile <url>", desc: "Download file dari link Sfile.mobi" },
  { cmd: ".kraken <url>", desc: "Download file dari link Krakenfiles" },
  { cmd: ".apkdl <nama_apk>", desc: "Cari link download APK Android" },
  { cmd: ".gethtml <url>", desc: "Download source code HTML halaman web" },
  { cmd: ".getjson <url>", desc: "Fetch & simpan response API JSON jadi file" },
  { cmd: ".getimg <url>", desc: "Ambil & kirim gambar utama (OG:Image) dari URL" },
  { cmd: ".getvid <url>", desc: "Ambil & kirim video (OG:Video) dari URL" },
  { cmd: ".directdl <url>", desc: "Download file langsung dari URL (PDF/ZIP/MP4/MP3)" },
];

const UA = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept": "*/*"
};

async function getJson(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { ...UA, ...(opts.headers || {}) } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function getBuf(url) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return { buf: Buffer.from(await r.arrayBuffer()), type: r.headers.get("content-type") || "" };
}

function extractYtId(url) {
  const m = String(url).match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

async function dlWithYtDlp(url, audioOnly = false) {
  const prefix = `ytdlp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const outTmpl = path.join(os.tmpdir(), `${prefix}.%(ext)s`);
  const args = audioOnly
    ? ["-x", "--audio-format", "mp3", "--no-playlist", "--no-warnings", "--max-filesize", "55M", "-o", outTmpl, url]
    : ["-f", "b[ext=mp4]/b", "--no-playlist", "--no-warnings", "--max-filesize", "55M", "-o", outTmpl, url];
  await execFileAsync("yt-dlp", args, { timeout: 60000 });
  const files = await fs.readdir(os.tmpdir());
  const found = files.find((f) => f.startsWith(prefix));
  if (!found) throw new Error("Output yt-dlp kosong");
  const full = path.join(os.tmpdir(), found);
  const buffer = await fs.readFile(full);
  await fs.unlink(full).catch(() => {});
  return { buffer, title: found };
}

async function fetchAioMedia(url, audioOnly = false) {
  const errors = [];
  try {
    const res = await dlWithYtDlp(url, audioOnly);
    return { buffer: res.buffer, title: "Media" };
  } catch (e) { errors.push("yt-dlp: " + (e.stderr?.split("\n")[0] || e.message)); }

  try {
    const d = await getJson(`https://api.ryzumi.net/api/downloader/all-in-one?url=${encodeURIComponent(url)}`);
    const items = d?.data?.medias || d?.medias || d?.result?.medias || [];
    const first = Array.isArray(items) ? (items.find((m) => m.url) || {}) : {};
    const mediaUrl = first.url || d?.data?.url || d?.url || d?.result?.url;
    if (mediaUrl) return { url: mediaUrl, title: d?.data?.title || d?.title || "Media" };
  } catch (e) { errors.push("ryzumi: " + e.message); }

  try {
    const d = await getJson(`https://api.siputzx.my.id/api/d/savefrom?url=${encodeURIComponent(url)}`);
    const list = d?.data?.url || d?.data || d?.result || [];
    const item = Array.isArray(list) ? (list.find((x) => x.url) || list[0]) : list;
    const mediaUrl = item?.url || d?.url;
    if (mediaUrl) return { url: mediaUrl, title: d?.data?.meta?.title || "Media" };
  } catch (e) { errors.push("siputzx: " + e.message); }

  throw new Error(errors.join(" | "));
}

async function fetchTikwm(url, hd = false) {
  const d = await getJson(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}${hd ? "&hd=1" : ""}`);
  if (d?.code !== 0 || !d?.data) throw new Error(d?.msg || "Gagal mengambil data TikTok");
  return d.data;
}

async function postTikwm(endpoint, params) {
  const d = await getJson(`https://www.tikwm.com/api/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Referer": "https://www.tikwm.com/",
      "Origin": "https://www.tikwm.com"
    },
    body: new URLSearchParams(params).toString()
  });
  if (d?.code !== 0 || !d?.data) throw new Error(d?.msg || "Gagal akses TikWM");
  return d.data;
}

export async function handleDownloaderCommand({ cmd, text, send, reply, config }) {
  const needUrl = (contoh) => {
    if (!text || !/^https?:\/\//i.test(text)) {
      reply(`📥 Contoh: *${config.prefix}${cmd} ${contoh}*`);
      return false;
    }
    return true;
  };

  if (cmd === "ttmp4" || cmd === "tthd") {
    if (!needUrl("https://vt.tiktok.com/xxx")) return true;
    const d = await fetchTikwm(text, cmd === "tthd");
    const vid = (cmd === "tthd" && d.hdplay) ? d.hdplay : d.play;
    if (!vid) throw new Error("Video TikTok tidak ditemukan.");
    await send({ video: { url: vid }, caption: `🎵 *${d.title || "TikTok"}*\n👤 ${d.author?.nickname || "-"}` });
    return true;
  }
  if (cmd === "ttmp3") {
    if (!needUrl("https://vt.tiktok.com/xxx")) return true;
    const d = await fetchTikwm(text);
    if (!d.music) throw new Error("Audio TikTok tidak ditemukan.");
    await send({ audio: { url: d.music }, mimetype: "audio/mpeg" });
    return true;
  }
  if (cmd === "ttslide") {
    if (!needUrl("https://vt.tiktok.com/xxx")) return true;
    const d = await fetchTikwm(text);
    const imgs = d.images || [];
    if (!imgs.length) throw new Error("Link ini bukan TikTok Slide/Foto.");
    for (const img of imgs.slice(0, 6)) await send({ image: { url: img } });
    return true;
  }
  if (cmd === "ttinfo") {
    if (!needUrl("https://vt.tiktok.com/xxx")) return true;
    const d = await fetchTikwm(text);
    await reply(`📊 *TikTok Info*\n📝 *Judul:* ${d.title || "-"}\n👤 *Author:* ${d.author?.nickname || "-"} (@${d.author?.unique_id || "-"})\n👁️ *Views:* ${(d.play_count || 0).toLocaleString("id-ID")}\n❤️ *Likes:* ${(d.digg_count || 0).toLocaleString("id-ID")}\n💬 *Komen:* ${(d.comment_count || 0).toLocaleString("id-ID")}\n🔁 *Share:* ${(d.share_count || 0).toLocaleString("id-ID")}`);
    return true;
  }
  if (cmd === "ttuser" || cmd === "ttstalk") {
    if (!text) { await reply(`👤 Contoh: *${config.prefix}${cmd} khaby.lame*`); return true; }
    const u = text.replace(/^@/, "").trim();
    const data = await postTikwm("user/info", { unique_id: u });
    const usr = data.user, st = data.stats || {};
    if (cmd === "ttstalk") {
      await send({ image: { url: usr.avatarLarger || usr.avatarMedium }, caption: `👤 *TikTok Profile*\n📛 *Nama:* ${usr.nickname}\n🆔 *Username:* @${usr.uniqueId}\n👥 *Followers:* ${(st.followerCount || 0).toLocaleString("id-ID")}\n🫂 *Following:* ${(st.followingCount || 0).toLocaleString("id-ID")}\n❤️ *Total Likes:* ${(st.heartCount || 0).toLocaleString("id-ID")}\n📝 *Bio:* ${usr.signature || "-"}` });
      return true;
    }
    const posts = await postTikwm("user/posts", { unique_id: u, count: "3" });
    const v = posts?.videos?.[0];
    if (!v?.play) throw new Error("User belum memiliki video publik.");
    await send({ video: { url: v.play }, caption: `🎬 *Post Terbaru @${usr.uniqueId}*\n📝 ${v.title || "-"}` });
    return true;
  }
  if (cmd === "ttsearch") {
    if (!text) { await reply(`🔍 Contoh: *${config.prefix}ttsearch coding aesthetic*`); return true; }
    const data = await postTikwm("feed/search", { keywords: text, count: "3" });
    const v = data?.videos?.[0];
    if (!v?.play) throw new Error("Video TikTok tidak ditemukan.");
    await send({ video: { url: v.play }, caption: `🔍 *TikTok Search:* ${text}\n📝 ${v.title || "-"}` });
    return true;
  }
  if (cmd === "ytmp4" || cmd === "ytshort" || cmd === "ytdoc") {
    if (!needUrl("https://youtube.com/watch?v=...")) return true;
    const m = await fetchAioMedia(text, false);
    const media = m.buffer ? m.buffer : { url: m.url };
    if (cmd === "ytdoc") await send({ document: media, mimetype: "video/mp4", fileName: "youtube.mp4" });
    else await send({ video: media, caption: `🎬 *${m.title}*` });
    return true;
  }
  if (cmd === "ytmp3" || cmd === "ytaudio") {
    if (!needUrl("https://youtube.com/watch?v=...")) return true;
    const m = await fetchAioMedia(text, true);
    const media = m.buffer ? m.buffer : { url: m.url };
    await send({ audio: media, mimetype: "audio/mpeg" });
    return true;
  }
  if (cmd === "ytthumb") {
    const id = extractYtId(text);
    if (!id) { await reply(`🖼️ Contoh: *${config.prefix}ytthumb https://youtu.be/dQw4w9WgXcQ*`); return true; }
    await send({ image: { url: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg` }, caption: `🖼️ *YouTube Thumbnail HD* (${id})` });
    return true;
  }
  if (cmd === "ytinfo") {
    if (!needUrl("https://youtu.be/...")) return true;
    const d = await getJson(`https://www.youtube.com/oembed?url=${encodeURIComponent(text)}&format=json`);
    await reply(`📺 *YouTube Info*\n📌 *Judul:* ${d.title}\n👤 *Channel:* ${d.author_name}\n🔗 *URL:* ${d.author_url}`);
    return true;
  }
  if (["ig", "igdl", "igreels", "igfoto", "igstory", "igtv", "fb", "fbhd", "fbreels", "threads", "threadsvid"].includes(cmd)) {
    if (!needUrl("https://www.instagram.com/reel/...")) return true;
    const m = await fetchAioMedia(text, false);
    const media = m.buffer ? m.buffer : { url: m.url };
    const isImg = cmd === "igfoto" || (m.url && /\.(jpg|jpeg|png|webp)(\?|$)/i.test(m.url));
    if (isImg) await send({ image: media, caption: `📸 *${cmd.toUpperCase()}*` });
    else await send({ video: media, caption: `🎬 *${cmd.toUpperCase()}*` });
    return true;
  }
  if (cmd === "igaudio") {
    if (!needUrl("https://www.instagram.com/reel/...")) return true;
    const m = await fetchAioMedia(text, true);
    await send({ audio: m.buffer ? m.buffer : { url: m.url }, mimetype: "audio/mpeg" });
    return true;
  }
  if (["twitter", "x", "ximg", "pinterest", "pin", "pinvid", "snackvideo", "likee", "capcut", "bilibili", "dailymotion"].includes(cmd)) {
    if (!needUrl("https://...")) return true;
    const m = await fetchAioMedia(text, false);
    const media = m.buffer ? m.buffer : { url: m.url };
    if (cmd === "ximg" || (m.url && /\.(jpg|jpeg|png|webp)(\?|$)/i.test(m.url))) await send({ image: media, caption: `🖼️ *${cmd.toUpperCase()}*` });
    else await send({ video: media, caption: `🎬 *${cmd.toUpperCase()}*` });
    return true;
  }
  if (cmd === "soundcloud" || cmd === "sc" || cmd === "spotifydl") {
    if (!needUrl("https://...")) return true;
    if (cmd === "spotifydl") {
      try {
        const meta = await getJson(`https://open.spotify.com/oembed?url=${encodeURIComponent(text)}`);
        await reply(`🎵 *Spotify Track:* ${meta.title}\n⏳ Mengambil audio...`);
      } catch {}
    }
    const m = await fetchAioMedia(text, true);
    await send({ audio: m.buffer ? m.buffer : { url: m.url }, mimetype: "audio/mpeg" });
    return true;
  }
  if (cmd === "reddit") {
    if (!needUrl("https://www.reddit.com/r/...")) return true;
    const arr = await getJson(text.split("?")[0].replace(/\/$/, "") + ".json", {
      headers: { "User-Agent": "ArabssBot-MD/2.0 (Termux; +https://github.com)" }
    });
    const post = arr?.[0]?.data?.children?.[0]?.data;
    if (!post) throw new Error("Post Reddit tidak ditemukan.");
    const vid = post.media?.reddit_video?.fallback_url;
    const img = post.url_overridden_by_dest;
    if (vid) await send({ video: { url: vid }, caption: `👽 *Reddit:* ${post.title}` });
    else if (img && /\.(jpg|jpeg|png|gif|webp)/i.test(img)) await send({ image: { url: img }, caption: `👽 *Reddit:* ${post.title}` });
    else await reply(`👽 *${post.title}*\n${post.selftext?.slice(0, 600) || post.url}`);
    return true;
  }
  if (cmd === "gitclone") {
    const m = text.match(/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/);
    if (!m) { await reply(`📦 Contoh: *${config.prefix}gitclone facebook/react*`); return true; }
    const cleanRepo = m[2].replace(/\.git$/, "");
    await send({ document: { url: `https://github.com/${m[1]}/${cleanRepo}/archive/refs/heads/main.zip` }, mimetype: "application/zip", fileName: `${cleanRepo}-main.zip` });
    return true;
  }
  if (cmd === "npmtgz") {
    if (!text) { await reply(`📦 Contoh: *${config.prefix}npmtgz axios*`); return true; }
    const d = await getJson(`https://registry.npmjs.org/${encodeURIComponent(text.trim())}/latest`);
    if (!d?.dist?.tarball) throw new Error("Tarball NPM tidak ditemukan.");
    await send({ document: { url: d.dist.tarball }, mimetype: "application/gzip", fileName: `${d.name.replace("/", "-")}-${d.version}.tgz` });
    return true;
  }
  if (cmd === "gdrive") {
    const m = text.match(/(?:\/d\/|id=)([A-Za-z0-9_-]{20,})/);
    if (!m) { await reply(`☁️ Contoh: *${config.prefix}gdrive https://drive.google.com/file/d/ID/view*`); return true; }
    await send({ document: { url: `https://drive.google.com/uc?export=download&id=${m[1]}` }, mimetype: "application/octet-stream", fileName: `gdrive-${m[1].slice(0, 8)}` });
    return true;
  }
  if (["mediafire", "sfile", "kraken"].includes(cmd)) {
    if (!needUrl("https://...")) return true;
    const html = await (await fetch(text, { headers: UA })).text();
    const dl = html.match(/href="(https:\/\/download\d+\.mediafire\.com[^"]+)"/i)?.[1]
      || html.match(/href="(https:\/\/[^"]*sfile\.mobi\/download[^"]+)"/i)?.[1]
      || html.match(/action="([^"]*krakenfiles[^"]+)"/i)?.[1];
    if (!dl) throw new Error(`Direct link ${cmd} tidak ditemukan.`);
    await send({ document: { url: dl }, mimetype: "application/octet-stream", fileName: `${cmd}-file` });
    return true;
  }
  if (cmd === "apkdl") {
    if (!text) { await reply(`📱 Contoh: *${config.prefix}apkdl Termux*`); return true; }
    const q = encodeURIComponent(text);
    await reply(`📱 *Pencarian APK: ${text}*\n🔗 APKPure: https://apkpure.com/search?q=${q}\n🔗 F-Droid: https://search.f-droid.org/?q=${q}\n🔗 APKMirror: https://www.apkmirror.com/?s=${q}`);
    return true;
  }
  if (cmd === "gethtml" || cmd === "getjson") {
    if (!needUrl("https://example.com")) return true;
    const { buf } = await getBuf(text);
    const ext = cmd === "getjson" ? "json" : "html";
    await send({ document: buf, mimetype: cmd === "getjson" ? "application/json" : "text/html", fileName: `download.${ext}` });
    return true;
  }
  if (cmd === "getimg" || cmd === "getvid") {
    if (!needUrl("https://example.com")) return true;
    const html = await (await fetch(text, { headers: UA })).text();
    if (cmd === "getimg") {
      const img = html.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i)?.[1]
        || html.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i)?.[1];
      if (!img) throw new Error("Gambar tidak ditemukan di halaman tersebut.");
      await send({ image: { url: img }, caption: `🖼️ *Extracted Image*` });
    } else {
      const vid = html.match(/property=["']og:video(?::url)?["'][^>]*content=["']([^"']+)["']/i)?.[1]
        || html.match(/<video[^>]+src=["'](https?:\/\/[^"']+)["']/i)?.[1];
      if (!vid) throw new Error("Video tidak ditemukan di halaman tersebut.");
      await send({ video: { url: vid }, caption: `🎬 *Extracted Video*` });
    }
    return true;
  }
  if (cmd === "directdl") {
    if (!needUrl("https://example.com/file.pdf")) return true;
    const { buf, type } = await getBuf(text);
    const name = text.split("/").pop()?.split("?")[0] || "file";
    await send({ document: buf, mimetype: type || "application/octet-stream", fileName: name });
    return true;
  }

  return false;
}
