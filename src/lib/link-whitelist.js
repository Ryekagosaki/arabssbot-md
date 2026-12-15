const DEFAULT_SAFE = ["youtube.com", "youtu.be", "github.com", "wikipedia.org"];

export function hasBlockedLink(text) {
  const urls = String(text || "").match(/(https?:\/\/[^\s]+|chat\.whatsapp\.com\/[A-Za-z0-9]+)/gi) || [];
  if (!urls.length) return false;
  const extra = String(process.env.SAFE_DOMAINS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const safe = [...DEFAULT_SAFE, ...extra];

  return urls.some((raw) => {
    if (/chat\.whatsapp\.com/i.test(raw)) return true;
    try {
      const host = new URL(raw).hostname.toLowerCase();
      return !safe.some((d) => host === d || host.endsWith("." + d));
    } catch {
      return true;
    }
  });
}
