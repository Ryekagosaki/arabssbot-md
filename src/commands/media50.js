import fs from "node:fs/promises";
import path from "node:path";
import { downloadMediaMessage } from "@rexxhayanasi/elaina-baileys";
import { runFfmpeg, runFfprobe, withTempDir, imageToWebpSticker as imageToWebp, videoToWebpSticker as videoToWebp } from "../lib/media.js";

export const MEDIA50_MENU_ITEMS = [
  { cmd: ".sblur", desc: "Sticker dengan efek blur halus" },
  { cmd: ".sgrey", desc: "Sticker hitam putih (grayscale)" },
  { cmd: ".sinvert", desc: "Sticker efek warna negatif (invert)" },
  { cmd: ".ssepia", desc: "Sticker nuansa retro sepia" },
  { cmd: ".spixel", desc: "Sticker efek pixel art / mozaik" },
  { cmd: ".srotate", desc: "Sticker diputar 90 derajat" },
  { cmd: ".sflip", desc: "Sticker dibalik horizontal (mirror)" },
  { cmd: ".sflop", desc: "Sticker dibalik vertikal" },
  { cmd: ".sbright", desc: "Sticker lebih terang (+brightness)" },
  { cmd: ".sdark", desc: "Sticker lebih gelap (-brightness)" },
  { cmd: ".scontrast", desc: "Sticker kontras tinggi" },
  { cmd: ".svignette", desc: "Sticker efek vignette gelap di tepi" },
  { cmd: ".sred", desc: "Sticker filter merah menyala" },
  { cmd: ".sblue", desc: "Sticker filter biru dingin" },
  { cmd: ".sgreen", desc: "Sticker filter hijau neon" },
  { cmd: ".sgold", desc: "Sticker filter emas hangat" },
  { cmd: ".sneon", desc: "Sticker efek saturasi neon tinggi" },
  { cmd: ".scrop", desc: "Sticker auto-crop 1:1 tengah" },
  { cmd: ".sround", desc: "Sticker bingkai gelap sinematik" },
  { cmd: ".shd", desc: "Sticker dipertajam (sharpen HD)" },
  { cmd: ".imgblur", desc: "Efek blur pada gambar" },
  { cmd: ".imggrey", desc: "Ubah gambar jadi hitam putih" },
  { cmd: ".imginvert", desc: "Ubah gambar jadi warna negatif" },
  { cmd: ".imgsepia", desc: "Ubah gambar jadi nuansa retro sepia" },
  { cmd: ".imgpixel", desc: "Ubah gambar jadi efek pixel art" },
  { cmd: ".imgrotate90", desc: "Putar gambar 90 derajat" },
  { cmd: ".imgrotate180", desc: "Putar gambar 180 derajat" },
  { cmd: ".imgflip", desc: "Balik gambar secara horizontal" },
  { cmd: ".imgflop", desc: "Balik gambar secara vertikal" },
  { cmd: ".imgbright", desc: "Cerahkan pencahayaan gambar" },
  { cmd: ".imgdark", desc: "Gelapkan pencahayaan gambar" },
  { cmd: ".imgcontrast", desc: "Tingkatkan kontras gambar" },
  { cmd: ".imgvignette", desc: "Tambah efek vignette pada gambar" },
  { cmd: ".imgred", desc: "Filter warna merah pada gambar" },
  { cmd: ".imgblue", desc: "Filter warna biru pada gambar" },
  { cmd: ".imggreen", desc: "Filter warna hijau pada gambar" },
  { cmd: ".imggold", desc: "Filter warna emas hangat" },
  { cmd: ".imgneon", desc: "Tingkatkan saturasi warna neon" },
  { cmd: ".imgcrop", desc: "Potong gambar jadi persegi 1:1" },
  { cmd: ".imginfo", desc: "Cek resolusi, format & ukuran gambar" },
  { cmd: ".togif", desc: "Konversi video menjadi GIF animasi" },
  { cmd: ".vid2webp", desc: "Konversi video menjadi sticker bergerak" },
  { cmd: ".boomerang", desc: "Efek video maju-mundur (boomerang)" },
  { cmd: ".slowmo", desc: "Perlambat kecepatan video (0.5x)" },
  { cmd: ".speedup", desc: "Percepat kecepatan video (2x)" },
  { cmd: ".vreverse", desc: "Putar balik video dari akhir ke awal" },
  { cmd: ".vflip", desc: "Balik video secara horizontal" },
  { cmd: ".vblur", desc: "Tambah efek blur pada video" },
  { cmd: ".vgrey", desc: "Ubah video jadi hitam putih" },
  { cmd: ".vmute", desc: "Hapus suara/audio dari video" },
];

const FILTERS = {
  blur: "boxblur=6:2",
  grey: "hue=s=0",
  invert: "negate",
  sepia: "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131",
  pixel: "scale=48:-1:flags=neighbor,scale=512:-1:flags=neighbor",
  rotate: "transpose=1",
  rotate90: "transpose=1",
  rotate180: "transpose=1,transpose=1",
  flip: "hflip",
  flop: "vflip",
  bright: "eq=brightness=0.22",
  dark: "eq=brightness=-0.22",
  contrast: "eq=contrast=1.6",
  vignette: "vignette=PI/4",
  red: "colorchannelmixer=1.4:0:0:0:0:0.7:0:0:0:0:0.7",
  blue: "colorchannelmixer=0.7:0:0:0:0:0.8:0:0:0:0:1.4",
  green: "colorchannelmixer=0.7:0:0:0:0:1.4:0:0:0:0:0.7",
  gold: "colorchannelmixer=1.2:0.2:0:0:0.1:1.0:0:0:0:0:0.5",
  neon: "eq=saturation=2.4:contrast=1.25",
  crop: "crop='min(iw,ih)':'min(iw,ih)'",
  round: "drawbox=x=0:y=0:w=iw:h=ih:color=black@0.35:t=18",
  hd: "unsharp=5:5:1.2:5:5:0.0",
};

const ALL_CMDS = new Set(MEDIA50_MENU_ITEMS.map((x) => x.cmd.slice(1)));

async function applyImageFilter(buf, vf) {
  return withTempDir(async (dir) => {
    const inp = path.join(dir, "in.png");
    const out = path.join(dir, "out.png");
    await fs.writeFile(inp, buf);
    await runFfmpeg(["-i", inp, "-vf", vf, out]);
    return fs.readFile(out);
  });
}

async function applyVideoFilter(buf, vfArgs, extra = []) {
  return withTempDir(async (dir) => {
    const inp = path.join(dir, "in.mp4");
    const out = path.join(dir, "out.mp4");
    await fs.writeFile(inp, buf);
    await runFfmpeg(["-i", inp, ...(vfArgs ? ["-vf", vfArgs] : []), ...extra, "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]);
    return fs.readFile(out);
  });
}

export async function handleMedia50Command({ cmd, msg, normalized, getMedia, send, reply, config }) {
  if (!ALL_CMDS.has(cmd)) return false;

  const media = getMedia ? getMedia(msg, normalized) : null;
  const isVidCmd = ["togif", "vid2webp", "boomerang", "slowmo", "speedup", "vreverse", "vflip", "vblur", "vgrey", "vmute"].includes(cmd);

  if (isVidCmd) {
    if (!media || media.type !== "video") {
      await reply(`🎬 Kirim atau reply *video* dengan caption *${config.prefix}${cmd}*`);
      return true;
    }
    const buf = await downloadMediaMessage(media.target, "buffer", {});
    if (cmd === "vid2webp") {
      const webp = await videoToWebp(buf, config.packname, config.author);
      await send({ sticker: webp });
      return true;
    }
    if (cmd === "togif") {
      const out = await applyVideoFilter(buf, "fps=12,scale=420:-2:flags=lanczos", ["-an"]);
      await send({ video: out, gifPlayback: true, caption: "🎞️ *Converted to GIF*" });
      return true;
    }
    if (cmd === "boomerang") {
      const out = await applyVideoFilter(buf, "split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1:a=0", ["-an"]);
      await send({ video: out, gifPlayback: true, caption: "🔁 *Boomerang*" });
      return true;
    }
    if (cmd === "slowmo") {
      const out = await applyVideoFilter(buf, "setpts=2.0*PTS", ["-an"]);
      await send({ video: out, caption: "🐢 *Slow Motion (0.5x)*" });
      return true;
    }
    if (cmd === "speedup") {
      const out = await applyVideoFilter(buf, "setpts=0.5*PTS", ["-an"]);
      await send({ video: out, caption: "⚡ *Speed Up (2x)*" });
      return true;
    }
    if (cmd === "vreverse") {
      const out = await applyVideoFilter(buf, "reverse", ["-an"]);
      await send({ video: out, caption: "⏪ *Reversed Video*" });
      return true;
    }
    if (cmd === "vflip") {
      const out = await applyVideoFilter(buf, "hflip");
      await send({ video: out, caption: "🪞 *Flipped Video*" });
      return true;
    }
    if (cmd === "vblur") {
      const out = await applyVideoFilter(buf, "boxblur=6:2");
      await send({ video: out, caption: "🌫️ *Blurred Video*" });
      return true;
    }
    if (cmd === "vgrey") {
      const out = await applyVideoFilter(buf, "hue=s=0");
      await send({ video: out, caption: "🖤 *Grayscale Video*" });
      return true;
    }
    if (cmd === "vmute") {
      const out = await applyVideoFilter(buf, null, ["-an", "-c:v", "copy"]);
      await send({ video: out, caption: "🔇 *Muted Video*" });
      return true;
    }
  }

  // Image / Sticker commands
  if (!media || (media.type !== "image" && media.type !== "sticker")) {
    await reply(`🖼️ Kirim atau reply *gambar/sticker* dengan caption *${config.prefix}${cmd}*`);
    return true;
  }
  const buf = await downloadMediaMessage(media.target, "buffer", {});

  if (cmd === "imginfo") {
    const info = await withTempDir(async (dir) => {
      const inp = path.join(dir, "in.bin");
      await fs.writeFile(inp, buf);
      const { stdout } = await runFfprobe(["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,codec_name", "-of", "json", inp]);
      return JSON.parse(stdout);
    });
    const st = info?.streams?.[0] || {};
    await reply(`🖼️ *Info Gambar*\n📐 *Resolusi:* ${st.width || "?"} x ${st.height || "?"}\n🎞️ *Codec:* ${st.codec_name || "?"}\n💾 *Ukuran:* ${(buf.length / 1024).toFixed(1)} KB`);
    return true;
  }

  const isStickerOut = cmd.startsWith("s");
  const key = isStickerOut ? cmd.slice(1) : cmd.slice(3);
  const vf = FILTERS[key];
  if (!vf) return false;

  const processed = await applyImageFilter(buf, vf);
  if (isStickerOut) {
    const webp = await imageToWebp(processed, config.packname, config.author);
    await send({ sticker: webp });
  } else {
    await send({ image: processed, caption: `🎨 *Efek ${cmd.toUpperCase()}*` });
  }
  return true;
}
