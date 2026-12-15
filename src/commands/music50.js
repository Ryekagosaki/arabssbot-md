import { assertMediaSize } from "../lib/media-guard.js";
import { fetchWithRetry } from "../lib/http-retry.js";
import fs from "node:fs";
import path from "node:path";
import util from "node:util";
import { execFile as execFileCb } from "node:child_process";
import { downloadMediaMessage } from "@rexxhayanasi/elaina-baileys";
import { runFfmpeg, runFfprobe, withTempDir } from "../lib/media.js";

const execFile = util.promisify(execFileCb);

export const MUSIC50_COMMANDS = [
  "play", "lagu", "lirik", "album", "artis", "coverlagu", "topindo", "topglobal", "radio", "soundcheck",
  "bass", "megabass", "nightcore", "slowed", "chipmunk", "deepvoice", "robot", "echo", "8daudio", "telephone",
  "underwater", "earrape", "reverseaudio", "tremolo", "vibrato",
  "tovn", "tomp3", "toaac", "towav", "cutaudio", "volume", "speedaudio", "fadein", "fadeout", "mono",
  "stereo", "normalize", "ringtone", "pitchup", "pitchdown",
  "binaural", "whitenoise", "pinknoise", "beepgen", "chord", "scale", "bpm", "transpose", "circle5", "metronom"
];

function getAudioOrVideoTarget(msg) {
  const qm = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  if (qm?.audioMessage || qm?.videoMessage || qm?.documentMessage) return { message: qm };
  if (msg.message?.audioMessage || msg.message?.videoMessage) return msg;
  return null;
}

const AUDIO_FILTERS = {
  bass: "equalizer=f=60:width_type=h:width=50:g=10",
  megabass: "equalizer=f=50:width_type=h:width=60:g=15,acompressor",
  nightcore: "asetrate=44100*1.25,aresample=44100,atempo=1.0",
  slowed: "asetrate=44100*0.85,aresample=44100,aecho=0.8:0.88:60:0.4",
  chipmunk: "asetrate=44100*1.5,aresample=44100",
  deepvoice: "asetrate=44100*0.72,aresample=44100",
  robot: "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75",
  echo: "aecho=0.8:0.9:500|1000:0.3|0.2",
  "8daudio": "apulsator=hz=0.125",
  telephone: "bandpass=f=1200:width_type=h:width=800",
  underwater: "lowpass=f=350",
  earrape: "volume=12dB",
  reverseaudio: "areverse",
  tremolo: "tremolo=f=8:d=0.7",
  vibrato: "vibrato=f=6:d=0.5",
  fadein: "afade=t=in:ss=0:d=3",
  fadeout: "afade=t=out:st=0:d=3",
  mono: "pan=mono|c0=0.5*c0+0.5*c1",
  stereo: "pan=stereo|c0=c0|c1=c0",
  normalize: "loudnorm",
  pitchup: "asetrate=44100*1.2,aresample=44100,atempo=0.8333",
  pitchdown: "asetrate=44100*0.8,aresample=44100,atempo=1.25"
};

const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_TO_SHARP = { DB: "C#", EB: "D#", GB: "F#", AB: "G#", BB: "A#" };

function normNote(n) {
  const u = n.toUpperCase();
  return FLAT_TO_SHARP[u] || u;
}

export async function handleMusic50Command({ sock, msg, cmd, args, text, jid, reply }) {
  if (!MUSIC50_COMMANDS.includes(cmd)) return false;

  if (cmd === "play") {
    if (!text) return await reply("🎵 Contoh: *.play Alan Walker Faded*"), true;
    try {
      let sent = false;
      try {
        await withTempDir(async (dir) => {
          const outTpl = path.join(dir, "song.%(ext)s");
          await execFile("yt-dlp", [
            "-f", "bestaudio/best",
            "-x", "--audio-format", "mp3",
            "--no-playlist", "--max-filesize", "20M",
            "--force-ipv4", "--extractor-args", "youtube:player_client=android",
            "-o", outTpl,
            `ytsearch1:${text}`
          ], { timeout: 45000 });
          const file = fs.readdirSync(dir).find((f) => f.startsWith("song."));
          if (file) {
            const buf = assertMediaSize(fs.readFileSync(path.join(dir, file)), 45);
            await sock.sendMessage(jid, { audio: buf, mimetype: "audio/mpeg", fileName: `${text}.mp3` }, { quoted: msg });
            sent = true;
          }
        });
      } catch {}

      if (!sent) {
        const r = await fetchWithRetry(`https://itunes.apple.com/search?term=${encodeURIComponent(text)}&media=music&limit=1`, { signal: AbortSignal.timeout(12000) });
        const d = await r.json();
        const t = d.results?.[0];
        if (!t?.previewUrl) throw new Error("Lagu tidak ditemukan.");
        const aud = Buffer.from(await (await fetchWithRetry(t.previewUrl)).arrayBuffer());
        await sock.sendMessage(jid, {
          audio: aud,
          mimetype: "audio/mp4",
          caption: `🎵 *${t.trackName}* — ${t.artistName} _(Preview 30s)_`
        }, { quoted: msg });
      }
    } catch (e) {
      await reply(`❌ Gagal memutar lagu: ${e.message}`);
    }
    return true;
  }

  if (cmd === "lagu" || cmd === "album" || cmd === "artis" || cmd === "coverlagu") {
    if (!text) return await reply(`🎵 Contoh: *.${cmd} Tulus Hati-Hati di Jalan*`), true;
    const entity = cmd === "album" ? "album" : cmd === "artis" ? "musicArtist" : "song";
    const r = await fetchWithRetry(`https://itunes.apple.com/search?term=${encodeURIComponent(text)}&media=music&entity=${entity}&limit=5`, { signal: AbortSignal.timeout(12000) });
    const d = await r.json();
    const item = d.results?.[0];
    if (!item) return await reply("❌ Tidak ditemukan di katalog musik."), true;

    if (cmd === "coverlagu") {
      const hd = (item.artworkUrl100 || "").replace("100x100bb", "1000x1000bb");
      const img = Buffer.from(await (await fetchWithRetry(hd)).arrayBuffer());
      await sock.sendMessage(jid, { image: img, caption: `🖼️ *Cover:* ${item.trackName || item.collectionName} — ${item.artistName}` }, { quoted: msg });
      return true;
    }

    if (cmd === "lagu") {
      const info = `🎵 *${item.trackName}*\n👤 Artis: ${item.artistName}\n💿 Album: ${item.collectionName}\n🎼 Genre: ${item.primaryGenreName}\n📅 Rilis: ${(item.releaseDate || "").slice(0, 10)}`;
      await reply(info);
      if (item.previewUrl) {
        const aud = Buffer.from(await (await fetchWithRetry(item.previewUrl)).arrayBuffer());
        await sock.sendMessage(jid, { audio: aud, mimetype: "audio/mp4" }, { quoted: msg });
      }
      return true;
    }

    if (cmd === "album") {
      const list = d.results.slice(0, 5).map((a, i) => `${i + 1}. *${a.collectionName}* — ${a.artistName} (${a.trackCount} lagu)`).join("\n");
      await reply(`💿 *HASIL ALBUM:*\n\n${list}`);
      return true;
    }

    if (cmd === "artis") {
      const list = d.results.slice(0, 5).map((a, i) => `${i + 1}. *${a.artistName}* (${a.primaryGenreName || "Musik"})`).join("\n");
      await reply(`🎤 *HASIL ARTIS:*\n\n${list}`);
      return true;
    }
  }

  if (cmd === "lirik") {
    const parts = text.split("-").map((s) => s.trim());
    if (parts.length < 2) return await reply("Format: *.lirik Artis - Judul Lagu*\nContoh: *.lirik Coldplay - Yellow*"), true;
    try {
      const r = await fetchWithRetry(`https://api.lyrics.ovh/v1/${encodeURIComponent(parts[0])}/${encodeURIComponent(parts.slice(1).join(" - "))}`, { signal: AbortSignal.timeout(12000) });
      const d = await r.json();
      if (!d.lyrics) throw new Error("Lirik tidak ditemukan.");
      await reply(`📜 *LIRIK: ${parts[0]} — ${parts.slice(1).join(" - ")}*\n\n${d.lyrics.trim().slice(0, 3500)}`);
    } catch {
      await reply("❌ Lirik tidak ditemukan. Pastikan format: *.lirik Artis - Judul*");
    }
    return true;
  }

  if (cmd === "topindo" || cmd === "topglobal") {
    const cc = cmd === "topindo" ? "id" : "us";
    const r = await fetchWithRetry(`https://itunes.apple.com/${cc}/rss/topsongs/limit=10/json`, { signal: AbortSignal.timeout(12000) });
    const d = await r.json();
    const entries = d.feed?.entry || [];
    const list = entries.map((e, i) => `${i + 1}. *${e["im:name"]?.label}* — ${e["im:artist"]?.label}`).join("\n");
    await reply(`🏆 *TOP 10 LAGU ${cmd === "topindo" ? "INDONESIA" : "GLOBAL"}*\n\n${list}`);
    return true;
  }

  if (cmd === "radio") {
    const q = text || "Indonesia";
    const r = await fetchWithRetry(`https://de1.api.radio-browser.info/json/stations/search?name=${encodeURIComponent(q)}&limit=8&hidebroken=true`, {
      headers: { "User-Agent": "ArabssBot/2.0" },
      signal: AbortSignal.timeout(12000)
    });
    const list = await r.json();
    if (!Array.isArray(list) || !list.length) return await reply("❌ Stasiun radio tidak ditemukan."), true;
    const out = list.map((s, i) => `${i + 1}. *${s.name.trim()}* (${s.countrycode || "-"})\n   🔗 ${s.url_resolved || s.url}`).join("\n");
    await reply(`📻 *STASIUN RADIO (${q})*\n\n${out}`);
    return true;
  }

  if (cmd === "soundcheck") {
    const target = getAudioOrVideoTarget(msg);
    if (!target) return await reply("Reply audio/VN/video dengan *.soundcheck*"), true;
    const buf = await downloadMediaMessage(target, "buffer", {});
    await withTempDir(async (dir) => {
      const inp = path.join(dir, "in.bin");
      fs.writeFileSync(inp, buf);
      const info = await runFfprobe(inp);
      const st = info.streams?.find((s) => s.codec_type === "audio") || {};
      const dur = Number(info.format?.duration || 0).toFixed(1);
      const kbps = Math.round(Number(info.format?.bit_rate || 0) / 1000);
      await reply(`🎚️ *AUDIO INFO*\n• Codec: *${st.codec_name || "-"}*\n• Durasi: *${dur} detik*\n• Bitrate: *${kbps} kbps*\n• Sample Rate: *${st.sample_rate || "-"} Hz*\n• Channels: *${st.channels || "-"}*`);
    });
    return true;
  }

  if (cmd in AUDIO_FILTERS || ["tovn", "tomp3", "toaac", "towav", "cutaudio", "volume", "speedaudio", "ringtone"].includes(cmd)) {
    const target = getAudioOrVideoTarget(msg);
    if (!target) return await reply(`Reply audio, VN, atau video dengan *.${cmd}*`), true;
    const buf = await downloadMediaMessage(target, "buffer", {});

    await withTempDir(async (dir) => {
      const inp = path.join(dir, "input.bin");
      fs.writeFileSync(inp, buf);

      if (cmd === "tovn") {
        const out = path.join(dir, "out.ogg");
        await runFfmpeg(["-y", "-i", inp, "-vn", "-c:a", "libopus", "-b:a", "48k", out]);
        await sock.sendMessage(jid, { audio: fs.readFileSync(out), mimetype: "audio/ogg; codecs=opus", ptt: true }, { quoted: msg });
        return;
      }

      if (cmd === "toaac" || cmd === "towav") {
        const ext = cmd === "toaac" ? "m4a" : "wav";
        const out = path.join(dir, `out.${ext}`);
        await runFfmpeg(["-y", "-i", inp, "-vn", out]);
        await sock.sendMessage(jid, { document: fs.readFileSync(out), fileName: `converted.${ext}`, mimetype: cmd === "toaac" ? "audio/mp4" : "audio/wav" }, { quoted: msg });
        return;
      }

      const out = path.join(dir, "out.mp3");
      if (cmd === "tomp3") {
        await runFfmpeg(["-y", "-i", inp, "-vn", "-b:a", "192k", out]);
      } else if (cmd === "cutaudio") {
        const ss = args[0] || "00:00";
        const dur = args[1] || "00:30";
        await runFfmpeg(["-y", "-ss", ss, "-t", dur, "-i", inp, "-vn", "-b:a", "192k", out]);
      } else if (cmd === "ringtone") {
        await runFfmpeg(["-y", "-ss", "0", "-t", "25", "-i", inp, "-vn", "-b:a", "192k", out]);
      } else if (cmd === "volume") {
        const vol = Math.min(5, Math.max(0.1, parseFloat(args[0]) || 1.5));
        await runFfmpeg(["-y", "-i", inp, "-vn", "-af", `volume=${vol}`, "-b:a", "192k", out]);
      } else if (cmd === "speedaudio") {
        const spd = Math.min(2.0, Math.max(0.5, parseFloat(args[0]) || 1.25));
        await runFfmpeg(["-y", "-i", inp, "-vn", "-af", `atempo=${spd}`, "-b:a", "192k", out]);
      } else {
        await runFfmpeg(["-y", "-i", inp, "-vn", "-af", AUDIO_FILTERS[cmd], "-b:a", "192k", out]);
      }

      await sock.sendMessage(jid, { audio: fs.readFileSync(out), mimetype: "audio/mpeg", fileName: `${cmd}.mp3` }, { quoted: msg });
    });
    return true;
  }

  if (["binaural", "whitenoise", "pinknoise", "beepgen", "metronom"].includes(cmd)) {
    await withTempDir(async (dir) => {
      const out = path.join(dir, `${cmd}.mp3`);
      if (cmd === "whitenoise" || cmd === "pinknoise") {
        const color = cmd === "whitenoise" ? "white" : "pink";
        await runFfmpeg(["-y", "-f", "lavfi", "-i", `anoisesrc=color=${color}:d=10`, "-b:a", "128k", out]);
      } else if (cmd === "binaural") {
        await runFfmpeg(["-y", "-f", "lavfi", "-i", "sine=frequency=200:duration=10", "-f", "lavfi", "-i", "sine=frequency=210:duration=10", "-filter_complex", "[0:a][1:a]amerge=inputs=2", "-b:a", "128k", out]);
      } else if (cmd === "beepgen") {
        const hz = Math.min(4000, Math.max(60, parseInt(args[0], 10) || 440));
        await runFfmpeg(["-y", "-f", "lavfi", "-i", `sine=frequency=${hz}:duration=4`, "-b:a", "128k", out]);
      } else if (cmd === "metronom") {
        const bpmVal = Math.min(240, Math.max(40, parseInt(args[0], 10) || 120));
        const interval = (60 / bpmVal).toFixed(4);
        await runFfmpeg(["-y", "-f", "lavfi", "-i", `sine=frequency=1000:duration=0.05,apad=whole_dur=${interval},aloop=loop=15:size=48000`, "-t", "10", "-b:a", "128k", out]);
      }
      await sock.sendMessage(jid, { audio: fs.readFileSync(out), mimetype: "audio/mpeg", fileName: `${cmd}.mp3` }, { quoted: msg });
    });
    return true;
  }

  if (cmd === "chord") {
    const q = (args[0] || "C").trim();
    const root = normNote(q.replace(/m|7|maj7|dim/gi, ""));
    const idx = NOTES.indexOf(root);
    if (idx === -1) return await reply("Contoh: *.chord C*, *.chord Am*, *.chord G7*"), true;
    const isMin = /m(?!aj)/i.test(q);
    const intervals = /maj7/i.test(q) ? [0, 4, 7, 11] : /7/.test(q) ? [0, isMin ? 3 : 4, 7, 10] : isMin ? [0, 3, 7] : [0, 4, 7];
    const notes = intervals.map((i) => NOTES[(idx + i) % 12]);
    await reply(`🎸 *Chord ${q}:* ${notes.join(" — ")}`);
    return true;
  }

  if (cmd === "scale") {
    const q = (args[0] || "C").trim();
    const isMin = /m$/i.test(q);
    const root = normNote(q.replace(/m$/i, ""));
    const idx = NOTES.indexOf(root);
    if (idx === -1) return await reply("Contoh: *.scale C* atau *.scale Am*"), true;
    const steps = isMin ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    await reply(`🎹 *Tangga Nada ${q}:* ${steps.map((s) => NOTES[(idx + s) % 12]).join(" - ")}`);
    return true;
  }

  if (cmd === "bpm") {
    const b = Math.min(300, Math.max(30, parseFloat(args[0]) || 120));
    const q = 60000 / b;
    await reply(`⏱️ *BPM ${b}*\n• 1/4 Note (Beat): *${q.toFixed(1)} ms*\n• 1/8 Note: *${(q / 2).toFixed(1)} ms*\n• 1/16 Note: *${(q / 4).toFixed(1)} ms*\n• Dotted 1/8: *${(q * 0.75).toFixed(1)} ms*`);
    return true;
  }

  if (cmd === "transpose") {
    const shift = parseInt(args[0], 10);
    const chords = args.slice(1);
    if (Number.isNaN(shift) || !chords.length) return await reply("Contoh: *.transpose +2 C G Am F*"), true;
    const out = chords.map((c) => {
      const m = c.match(/^([A-Ga-g][#b]?)(.*)$/);
      if (!m) return c;
      const idx = NOTES.indexOf(normNote(m[1]));
      if (idx === -1) return c;
      return NOTES[((idx + shift) % 12 + 12) % 12] + m[2];
    });
    await reply(`🎼 *Transpose (${shift >= 0 ? "+" : ""}${shift}):*\n${out.join("  ")}`);
    return true;
  }

  if (cmd === "circle5") {
    await reply("⭕ *Circle of Fifths:*\nMayor: C — G — D — A — E — B — F# — Db — Ab — Eb — Bb — F\nMinor: Am — Em — Bm — F#m — C#m — G#m — D#m — Bbm — Fm — Cm — Gm — Dm");
    return true;
  }

  return false;
}
