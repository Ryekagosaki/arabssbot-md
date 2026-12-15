export function parseWithDynamicPrefix(rawText, cfgPrefix = ".") {
  const txt = String(rawText || "").trim();
  if (!txt) return null;
  const prefixes = String(cfgPrefix || ".").split(",").map((p) => p.trim()).filter(Boolean);
  const matched = prefixes.find((p) => txt.startsWith(p));
  if (!matched) return null;
  const body = txt.slice(matched.length).trim();
  if (!body) return null;
  const [cmdRaw, ...args] = body.split(/\s+/);
  return {
    prefix: matched,
    cmd: cmdRaw.toLowerCase(),
    args,
    text: body.slice(cmdRaw.length).trim()
  };
}
