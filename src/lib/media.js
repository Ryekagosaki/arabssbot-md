import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";

const execFileAsync = promisify(execFile);

export async function checkFfmpeg() {
  try {
    await execFileAsync("ffmpeg", ["-version"]);
    return true;
  } catch {
    return false;
  }
}

export async function runFfmpeg(args) {
  return execFileAsync("ffmpeg", ["-y", ...args], { maxBuffer: 25 * 1024 * 1024 });
}

export async function runFfprobe(args) {
  return execFileAsync("ffprobe", args, { maxBuffer: 10 * 1024 * 1024 });
}

export async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "elaina-bot-"));
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export function buildStickerExif(packname, author, emojis = ["✨"], extra = {}) {
  const json = {
    "sticker-pack-id": crypto.randomBytes(16).toString("hex"),
    "sticker-pack-name": packname,
    "sticker-pack-publisher": author,
    emojis,
    ...extra,
  };
  const exifAttr = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  const jsonBuff = Buffer.from(JSON.stringify(json), "utf-8");
  exifAttr.writeUIntLE(jsonBuff.length, 14, 4);
  return Buffer.concat([exifAttr, jsonBuff]);
}

export function injectExifToWebp(webpBuffer, exifBuffer) {
  if (
    webpBuffer.slice(0, 4).toString("ascii") !== "RIFF" ||
    webpBuffer.slice(8, 12).toString("ascii") !== "WEBP"
  ) {
    return webpBuffer;
  }

  let body = webpBuffer.slice(12);
  if (body.slice(0, 4).toString("ascii") === "VP8X") {
    body = Buffer.from(body);
    body[8] |= 0x08;
  } else {
    const vp8x = Buffer.alloc(18);
    vp8x.write("VP8X", 0, 4, "ascii");
    vp8x.writeUInt32LE(10, 4);
    vp8x[8] = 0x08 | 0x10;
    vp8x.writeUIntLE(511, 12, 3);
    vp8x.writeUIntLE(511, 15, 3);
    body = Buffer.concat([vp8x, body]);
  }

  const paddedExif =
    exifBuffer.length % 2 === 1 ? Buffer.concat([exifBuffer, Buffer.from([0x00])]) : exifBuffer;
  const chunkHeader = Buffer.alloc(8);
  chunkHeader.write("EXIF", 0, 4, "ascii");
  chunkHeader.writeUInt32LE(exifBuffer.length, 4);

  const riffHeader = Buffer.alloc(12);
  riffHeader.write("RIFF", 0, 4, "ascii");
  riffHeader.write("WEBP", 8, 4, "ascii");

  const out = Buffer.concat([riffHeader, body, chunkHeader, paddedExif]);
  out.writeUInt32LE(out.length - 8, 4);
  return out;
}

export async function imageToWebpSticker(inputBuffer, packname, author) {
  return withTempDir(async (dir) => {
    const inFile = path.join(dir, "input");
    const outFile = path.join(dir, "output.webp");
    await fs.writeFile(inFile, inputBuffer);
    await runFfmpeg([
      "-i", inFile,
      "-vf", "scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000",
      "-vcodec", "libwebp",
      "-lossless", "0",
      "-q:v", "80",
      "-preset", "default",
      "-an",
      outFile,
    ]);
    const webp = await fs.readFile(outFile);
    return injectExifToWebp(webp, buildStickerExif(packname, author));
  });
}

export async function videoToWebpSticker(inputBuffer, packname, author) {
  return withTempDir(async (dir) => {
    const inFile = path.join(dir, "input.mp4");
    const outFile = path.join(dir, "output.webp");
    await fs.writeFile(inFile, inputBuffer);
    await runFfmpeg([
      "-i", inFile,
      "-t", "8",
      "-vf", "fps=12,scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000",
      "-vcodec", "libwebp",
      "-lossless", "0",
      "-q:v", "55",
      "-loop", "0",
      "-preset", "default",
      "-an",
      outFile,
    ]);
    const webp = await fs.readFile(outFile);
    return injectExifToWebp(webp, buildStickerExif(packname, author));
  });
}

export async function webpToPng(webpBuffer) {
  return withTempDir(async (dir) => {
    const inFile = path.join(dir, "in.webp");
    const outFile = path.join(dir, "out.png");
    await fs.writeFile(inFile, webpBuffer);
    await runFfmpeg(["-i", inFile, outFile]);
    return fs.readFile(outFile);
  });
}

export async function convertAudioEffect(inputBuffer, filter = null, toPtt = false) {
  return withTempDir(async (dir) => {
    const inFile = path.join(dir, "in_media");
    const outFile = path.join(dir, toPtt ? "out.ogg" : "out.mp3");
    await fs.writeFile(inFile, inputBuffer);
    const args = ["-i", inFile, "-vn"];
    if (filter) {
      args.push("-af", filter);
    }
    if (toPtt) {
      args.push("-c:a", "libopus", "-b:a", "48k", "-ac", "1", "-ar", "48000");
    } else {
      args.push("-c:a", "libmp3lame", "-b:a", "128k");
    }
    args.push(outFile);
    await runFfmpeg(args);
    return fs.readFile(outFile);
  });
}
