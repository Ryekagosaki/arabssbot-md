import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import pkg from "protobufjs";
import { generateWAMessageFromContent, prepareWAMessageMedia, proto } from "@rexxhayanasi/elaina-baileys";
import {
  buildStickerExif,
  injectExifToWebp,
  runFfmpeg,
  runFfprobe,
  withTempDir,
} from "./media.js";

const { Writer } = pkg;
const MAX_SOUND_STICKER_SEC = 5;

let protoPatched = false;
function ensureAudioStickerProtoPatch() {
  if (protoPatched) return;
  protoPatched = true;

  const StickerMsg = proto.Message.StickerMessage || proto.StickerMessage;
  const AudioMsg = proto.Message.AudioMessage || proto.AudioMessage;
  const originalEncode = proto.Message.encode.bind(proto.Message);

  proto.Message.encode = function patchedEncode(message, writer) {
    if (message?.stickerMessage?._audioMessage) {
      const w = writer || Writer.create();
      const audioObj = message.stickerMessage._audioMessage;
      const cleanSticker = { ...message.stickerMessage };
      delete cleanSticker._audioMessage;

      const stickerWriter = StickerMsg.encode(cleanSticker);
      const audioBytes = AudioMsg.encode(audioObj).finish();
      stickerWriter.uint32((26 << 3) | 2).bytes(audioBytes);
      const stickerBytes = stickerWriter.finish();

      const innerMsgWriter = Writer.create();
      innerMsgWriter.uint32((26 << 3) | 2).bytes(stickerBytes);
      const innerMsgBytes = innerMsgWriter.finish();

      const futureProofWriter = Writer.create();
      futureProofWriter.uint32((1 << 3) | 2).bytes(innerMsgBytes);
      const futureProofBytes = futureProofWriter.finish();

      w.uint32((134 << 3) | 2).bytes(futureProofBytes);

      if (message.messageContextInfo && proto.MessageContextInfo) {
        const ctxBytes = proto.MessageContextInfo.encode(message.messageContextInfo).finish();
        w.uint32((35 << 3) | 2).bytes(ctxBytes);
      }
      return w;
    }
    return originalEncode(message, writer);
  };
}

function makeWaveform(buf) {
  const wf = new Uint8Array(64);
  const step = Math.max(1, Math.floor(buf.length / 64));
  for (let i = 0; i < 64; i++) {
    const val = buf[(i * step) % buf.length] || 32;
    wf[i] = Math.min(100, Math.max(10, Math.round((val / 255) * 90) + 10));
  }
  return wf;
}

export async function createAndSendSoundSticker(
  sock,
  jid,
  { visualBuffer, isVideo, audioBuffer = null, packname, author },
  quoted,
  trackSentId
) {
  ensureAudioStickerProtoPatch();

  return withTempDir(async (dir) => {
    const visualPath = path.join(dir, isVideo ? "visual.mp4" : "visual_img");
    const webpPath = path.join(dir, "sticker.webp");
    const audioInPath = path.join(dir, "audio_in");
    const oggPath = path.join(dir, "audio.ogg");

    await fs.writeFile(visualPath, visualBuffer);

    let durationSec = MAX_SOUND_STICKER_SEC;
    if (audioBuffer) {
      await fs.writeFile(audioInPath, audioBuffer);
      const { stdout } = await runFfprobe([
        "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", audioInPath,
      ]);
      const parsed = parseFloat(stdout.trim());
      if (!Number.isNaN(parsed) && parsed > 0) durationSec = Math.min(parsed, MAX_SOUND_STICKER_SEC);
    } else if (isVideo) {
      const { stdout: streamsOut } = await runFfprobe([
        "-v", "error", "-select_streams", "a",
        "-show_entries", "stream=codec_type", "-of", "csv=p=0", visualPath,
      ]);
      if (!streamsOut.trim()) {
        throw new Error("Video ini tidak punya suara! Kirim video bersuara atau reply audio dengan gambar.");
      }
      const { stdout: durOut } = await runFfprobe([
        "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", visualPath,
      ]);
      const parsed = parseFloat(durOut.trim());
      if (!Number.isNaN(parsed) && parsed > 0) durationSec = Math.min(parsed, MAX_SOUND_STICKER_SEC);
    } else {
      throw new Error("Audio tidak ditemukan! Kirim video bersuara atau reply pesan audio dengan gambar.");
    }

    const audioSource = audioBuffer ? audioInPath : visualPath;
    const vf = isVideo
      ? "fps=10,scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000"
      : "scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000";

    const webpArgs = ["-i", visualPath];
    if (isVideo) webpArgs.push("-t", String(durationSec), "-loop", "0");
    webpArgs.push(
      "-vf", vf, "-vcodec", "libwebp", "-lossless", "0",
      "-compression_level", "1", "-q:v", isVideo ? "42" : "75", "-preset", "default", "-an", webpPath
    );

    const oggArgs = [
      "-i", audioSource, "-t", String(durationSec), "-vn", "-map", "0:a:0",
      "-c:a", "libopus", "-application", "voip", "-b:a", "32k", "-ac", "1", "-ar", "48000", oggPath,
    ];

    await Promise.all([runFfmpeg(webpArgs), runFfmpeg(oggArgs)]);

    let rawWebp = await fs.readFile(webpPath);
    if (isVideo && rawWebp.length > 480 * 1024) {
      await runFfmpeg([
        "-i", visualPath, "-t", String(durationSec), "-loop", "0",
        "-vf", "fps=8,scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000",
        "-vcodec", "libwebp", "-lossless", "0", "-compression_level", "1", "-q:v", "25", "-an", webpPath,
      ]);
      rawWebp = await fs.readFile(webpPath);
    }

    const oggBuffer = await fs.readFile(oggPath);
    const soundSha256 = crypto.createHash("sha256").update(oggBuffer).digest("base64");
    const exif = buildStickerExif(packname, author, ["🔊"], { "sound-sha256": soundSha256 });
    const webpBuffer = injectExifToWebp(rawWebp, exif);

    const [stickerMedia, audioMedia] = await Promise.all([
      prepareWAMessageMedia({ sticker: webpBuffer }, { upload: sock.waUploadToServer }),
      prepareWAMessageMedia(
        { audio: oggBuffer, mimetype: "audio/ogg; codecs=opus", ptt: false },
        { upload: sock.waUploadToServer }
      ),
    ]);

    const stickerMsgObj = stickerMedia.stickerMessage;
    const audioMsgObj = audioMedia.audioMessage;
    audioMsgObj.seconds = Math.max(1, Math.round(durationSec));
    audioMsgObj.ptt = false;
    audioMsgObj.waveform = makeWaveform(oggBuffer);
    audioMsgObj.mediaKeyTimestamp = Math.floor(Date.now() / 1000);

    const waMsg = generateWAMessageFromContent(
      jid,
      { stickerMessage: { ...stickerMsgObj, width: 512, height: 512, isAnimated: isVideo } },
      { quoted }
    );
    waMsg.message.stickerMessage._audioMessage = audioMsgObj;

    await sock.relayMessage(jid, waMsg.message, { messageId: waMsg.key.id });
    if (waMsg?.key?.id && trackSentId) trackSentId(waMsg.key.id);
    return { mode: "native-sound-sticker", durationSec: Math.round(durationSec) };
  });
}
