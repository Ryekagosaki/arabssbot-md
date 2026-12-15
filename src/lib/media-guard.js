export function assertMediaSize(buf, maxMb = 45) {
  if (!buf || !Buffer.isBuffer(buf)) return buf;
  const mb = buf.length / (1024 * 1024);
  if (mb > maxMb) {
    throw new Error(`Ukuran file terlalu besar (${mb.toFixed(1)} MB), maksimal ${maxMb} MB.`);
  }
  return buf;
}
