// Bridge between orchestrator SSE events and dashboard UI state.
// Orchestrator emits named events (`status`, `pairing`, `log`); the dashboard
// consumes a small list of actions instead of knowing the wire format.

const TERMINAL_STATUSES = new Set(["CONNECTED", "STOPPED", "EXPIRED", "ERROR"]);

function parsePayload(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function parseInstanceEvent(event, raw) {
  const payload = parsePayload(raw);
  if (!payload) return [{ type: 'log', line: String(raw ?? '') }];

  if (event === 'pairing') {
    return payload.pairingCode ? [{ type: 'pairing', code: payload.pairingCode }] : [];
  }

  if (event === 'log') {
    return typeof payload.line === 'string' ? [{ type: 'log', line: payload.line }] : [];
  }

  if (event === "status") {
    const actions = [];
    if (payload.pairingCode) actions.push({ type: "pairing", code: payload.pairingCode });
    if (typeof payload.error === "string" && payload.error) actions.push({ type: "log", line: payload.error });
    if (TERMINAL_STATUSES.has(payload.status)) {
      const action = { type: 'terminal', status: payload.status };
      if (typeof payload.error === 'string' && payload.error) action.error = payload.error;
      actions.push(action);
    }
    return actions;
  }

  // Legacy unnamed messages from older orchestrator builds.
  if (payload.type === 'pairing_code' && payload.code) {
    return [{ type: 'pairing', code: payload.code }];
  }
  if (payload.type === 'connected') {
    return [{ type: 'terminal', status: 'CONNECTED' }];
  }
  if (typeof payload.line === 'string') {
    return [{ type: 'log', line: payload.line }];
  }
  return [];
}
