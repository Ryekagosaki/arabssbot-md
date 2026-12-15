export function isSafePublicUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || "").trim());
    if (!["http:", "https:"].includes(u.protocol)) return false;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost"
      || h === "0.0.0.0"
      || h.startsWith("127.")
      || h.startsWith("10.")
      || h.startsWith("192.168.")
      || h.startsWith("169.254.")
      || /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)
      || h === "::1"
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
