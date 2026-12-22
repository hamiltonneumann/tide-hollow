// HTTP calls to the room server's /api routes, and the room WebSocket address.

export interface Health { on: boolean; googleClientId: string }

/** Asks the server whether multiplayer is available. Off (offline demo) if it doesn't answer in time or isn't configured. */
export async function checkHealth(timeoutMs = 2500): Promise<Health> {
  const off: Health = { on: false, googleClientId: '' };
  try {
    const c = new AbortController();
    setTimeout(() => c.abort(), timeoutMs);
    const r = await fetch('/api/health', { signal: c.signal });
    const j = await r.json();
    if (!j.ok || j.service !== 'tidehollow-rooms' || !j.configured) return off;
    return { on: true, googleClientId: j.google_client_id || '' };
  } catch (e) { return off; }
}

/** Thrown when an /api call fails. signedOut means the session token is no longer valid. */
export class ApiError extends Error {
  constructor(message: string, readonly signedOut: boolean) { super(message); }
}

/** GET (no body) or POST JSON to an /api route; returns the response's data field. */
export async function apiCall<T = any>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json();
  const signedOut = r.status === 401 && j.error === 'signed out';
  if (signedOut || !j.ok) throw new ApiError(j.error || 'server error', signedOut);
  return j.data as T;
}

/** The WebSocket address of an island's room. */
export const roomUrl = (code: string, area = ''): string =>
  (location.protocol === 'https:' ? 'wss:' : 'ws:') + '//' + location.host + '/ws/' + code + (area ? '?area=' + encodeURIComponent(area) : '');
