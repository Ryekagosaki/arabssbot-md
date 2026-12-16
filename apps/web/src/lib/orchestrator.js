const ORCH_URL = process.env.ORCHESTRATOR_URL || 'http://127.0.0.1:4001';
const ORCH_SECRET = process.env.ORCHESTRATOR_SECRET;
if (!ORCH_SECRET) {
  throw new Error('ORCHESTRATOR_SECRET wajib di-set di environment. Tidak ada fallback default untuk keamanan.');
}

export async function orchFetch(path, options = {}) {
  const res = await fetch(`${ORCH_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      // Orchestrator accepts both names; compose exposes ORCHESTRATOR_SECRET.
      'x-orchestrator-secret': ORCH_SECRET,
      'x-internal-secret': ORCH_SECRET,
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
