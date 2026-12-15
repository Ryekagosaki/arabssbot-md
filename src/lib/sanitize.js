export function cleanText(input, maxLen = 4000) {
  return String(input || "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLen);
}

export function chunkText(text, maxLen = 3500) {
  const str = String(text || "");
  if (str.length <= maxLen) return [str];
  const chunks = [];
  let cur = "";
  for (const line of str.split("\n")) {
    if ((cur + "\n" + line).length > maxLen) {
      if (cur) chunks.push(cur);
      cur = line.slice(0, maxLen);
    } else {
      cur = cur ? cur + "\n" + line : line;
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}
