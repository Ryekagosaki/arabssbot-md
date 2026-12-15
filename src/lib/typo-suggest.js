function editDist(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

export function suggestCommands(input, menuCategories = []) {
  const q = String(input || "").toLowerCase().trim();
  if (q.length < 2) return [];
  const pool = new Set();
  for (const cat of menuCategories) {
    for (const item of cat.commands || []) {
      const name = typeof item === "string" ? item : (item.cmd || item.name || "");
      if (name) pool.add(name.toLowerCase());
    }
  }
  return [...pool]
    .map((c) => ({ c, d: editDist(q, c) }))
    .filter((x) => x.d > 0 && x.d <= 2)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .map((x) => x.c);
}
