const startedAt = Date.now();
let totalCommands = 0;
let totalErrors = 0;
const cmdCounts = new Map();

export function recordCommand(cmd) {
  if (!cmd) return;
  totalCommands++;
  cmdCounts.set(cmd, (cmdCounts.get(cmd) || 0) + 1);
  if (cmdCounts.size > 600) cmdCounts.clear();
}

export function recordError() {
  totalErrors++;
}

export function getMetricsSnapshot() {
  const rssMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
  const upMin = Math.round((Date.now() - startedAt) / 60000);
  const top = [...cmdCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([k, v]) => `${k}:${v}`)
    .join(", ");
  return { totalCommands, totalErrors, rssMb, upMin, top: top || "-" };
}
