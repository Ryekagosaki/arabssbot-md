const cache = new Map();

export function getCached(key) {
  const item = cache.get(key);
  if (!item) return null;
  if (Date.now() > item.exp) {
    cache.delete(key);
    return null;
  }
  return item.val;
}

export function setCached(key, val, ttlMs = 180000) {
  if (cache.size > 250) {
    const firstKey = cache.keys().next().value;
    if (firstKey !== undefined) cache.delete(firstKey);
  }
  cache.set(key, { val, exp: Date.now() + ttlMs });
  return val;
}
