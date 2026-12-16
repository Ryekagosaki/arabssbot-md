const ORCH_URL = process.env.ORCHESTRATOR_URL || 'http://127.0.0.1:4001';

function getOrchSecret() {
  const secret = process.env.ORCHESTRATOR_SECRET;
  if (!secret) {
    throw new Error('ORCHESTRATOR_SECRET wajib di-set di environment. Tidak ada fallback default untuk keamanan.');
  }
  return secret;
}

export async function orchFetch(path, options = {}) {
  const secret = getOrchSecret();
  const res = await fetch(`${ORCH_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      // Orchestrator accepts both names; compose exposes ORCHESTRATOR_SECRET.
      'x-orchestrator-secret': secret,
      'x-internal-secret': secret,
      ...(options.headers || {})
    },
    cache: 'no-store'
  });
  return res;
}

export async function getSlotsStatus() {
  try {
    const res = await orchFetch('/slots');
    if (!res.ok) return { active: 0, max: 20, available: 20, offline: true };
    return await res.json();
  } catch {
    return { active: 0, max: 20, available: 20, offline: true };
  }
}
