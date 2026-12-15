let attempts = 0;

export function resetReconnectBackoff() {
  attempts = 0;
}

export function nextReconnectDelayMs() {
  attempts++;
  return Math.min(30000, 2000 * Math.pow(2, Math.min(attempts - 1, 4)));
}
