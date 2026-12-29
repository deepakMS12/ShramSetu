// Talks to the Shram Setu backend (/api/v1). The access token lives in memory only; the refresh token is kept in
// localStorage so a reload keeps you signed in. A 401 refreshes once and retries. You are signed out only when the
// server refuses the refresh token; a busy or unreachable server never ends the session.

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const BASE = '/api/v1';
const BUSY = 'Too many requests. Wait a minute and try again.';
const REFRESH_KEY = 'ss.refresh';

let accessToken: string | null = null;
let refreshing: Promise<SessionCheck> | null = null;
const signedOutListeners = new Set<() => void>();

export const tokens = {
  set(access: string, refresh: string) {
    accessToken = access;
    try { localStorage.setItem(REFRESH_KEY, refresh); } catch { /* private mode: stay signed in for this tab only */ }
  },
  clear() {
    accessToken = null;
    try { localStorage.removeItem(REFRESH_KEY); } catch { /* ignore */ }
  },
  refreshToken(): string | null {
    try { return localStorage.getItem(REFRESH_KEY); } catch { return null; }
  },
  hasSession() { return Boolean(accessToken || this.refreshToken()); },
};

export const onSignedOut = (fn: () => void) => { signedOutListeners.add(fn); return () => { signedOutListeners.delete(fn); }; };

/** What came of asking for a new access token. 'unavailable' means the session may still be good: try again later. */
export type SessionCheck = { state: 'ok' } | { state: 'expired' } | { state: 'unavailable'; status: number; retryAfterMs: number };

/** The server's answers that mean "this refresh token is no good". Anything else (429, 5xx, no network) is temporary. */
const REFUSED = [400, 401, 403];
const TRIES = 3;
/** A longer wait than this is not worth holding the page for; the caller shows a "try again" screen instead. */
const LONGEST_WAIT = 5_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Retry-After is either seconds or a date. Returns 0 when it is missing or unreadable. */
export function retryAfter(value: string | null, now = Date.now()) {
  if (!value) return 0;
  const ms = /^\d+$/.test(value.trim()) ? Number(value) * 1000 : Date.parse(value) - now;
  return Number.isFinite(ms) && ms > 0 ? ms : 0;
}

async function requestTokens(): Promise<SessionCheck> {
  let status = 0;
  let wait = 0;
  for (let i = 0; i < TRIES; i++) {
    // Read again on every try: another tab may have renewed the session meanwhile.
    const rt = tokens.refreshToken();
    if (!rt) return { state: 'expired' };
    let asked = 0;
    try {
      const res = await fetch(`${BASE}/auth/refresh`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: rt }),
      });
      if (res.ok) {
        const body = await res.json();
        if (!tokens.refreshToken()) return { state: 'expired' }; // signed out while this was on its way
        tokens.set(body.data.accessToken, body.data.refreshToken);
        return { state: 'ok' };
      }
      status = res.status;
      if (REFUSED.includes(status)) {
        if (tokens.refreshToken() !== rt) continue; // another tab already swapped this token for a new one
        return { state: 'expired' };
      }
      asked = retryAfter(res.headers.get('Retry-After'));
    } catch {
      status = 0; // no network, or an answer that is not JSON
    }
    wait = asked || 1000 * 2 ** i;
    if (i === TRIES - 1 || wait > LONGEST_WAIT) break;
    await sleep(wait);
  }
  return { state: 'unavailable', status, retryAfterMs: wait };
}

/** Everyone who needs a new token at the same moment shares one request. */
function refresh(): Promise<SessionCheck> {
  refreshing ??= requestTokens().finally(() => { refreshing = null; });
  return refreshing;
}

/** Makes sure an access token exists (used when the app starts). */
export const ensureSession = async (): Promise<SessionCheck> => (accessToken ? { state: 'ok' } : refresh());

/** Errors that say nothing about the session: no connection, too many requests, or a server problem. */
export const isTemporary = (e: unknown) => e instanceof ApiError && (e.status === 0 || e.status === 408 || e.status === 429 || e.status >= 500);

type Query = Record<string, string | number | boolean | undefined | null | string[]>;
interface Options { method?: string; body?: unknown; query?: Query; signal?: AbortSignal; form?: FormData }

function url(path: string, query?: Query) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) continue;
    qs.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  const s = qs.toString();
  return `${BASE}${path}${s ? `?${s}` : ''}`;
}

async function send(path: string, o: Options): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  let body: BodyInit | undefined;
  if (o.form) body = o.form;
  else if (o.body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(o.body); }
  return fetch(url(path, o.query), { method: o.method ?? 'GET', headers, body, signal: o.signal });
}

/** Sends the request, renewing the session once when it has run out. */
async function request(path: string, o: Options): Promise<Response> {
  let res: Response;
  try {
    res = await send(path, o);
    if (res.status === 401 && tokens.refreshToken() && !path.startsWith('/auth/')) {
      const session = await refresh();
      if (session.state === 'ok') res = await send(path, o);
      else if (session.state === 'expired') { tokens.clear(); signedOutListeners.forEach((f) => f()); }
      else throw new ApiError(session.status, session.status === 429 ? BUSY : 'Could not renew your session. Try again in a moment.');
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError' || e instanceof ApiError) throw e;
    throw new ApiError(0, 'Could not reach the server. Check your internet connection.');
  }
  return res;
}

/** Reads the answer. Throws ApiError with the server's message. */
async function unwrap<T>(res: Response): Promise<T> {
  let json: { success?: boolean; data?: T; message?: string } | null = null;
  try { json = await res.json(); } catch { /* empty or non-JSON body */ }
  if (!res.ok || json?.success === false) {
    const fallback = res.status === 429 ? BUSY
      : res.status >= 500 ? 'The server had a problem. Try again in a moment.' : 'Something went wrong.';
    throw new ApiError(res.status, json?.message || fallback);
  }
  return (json?.data ?? null) as T;
}

/** Calls the API and returns `data`. Throws ApiError with the server's message. */
export const api = async <T = unknown,>(path: string, o: Options = {}): Promise<T> => unwrap<T>(await request(path, o));

/** Downloads a file (the session is needed, so a plain link would not work) and saves it as `name`. */
export async function download(path: string, name: string, query?: Query) {
  const res = await request(path, { query });
  if (!res.ok) await unwrap(res);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await res.blob());
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export const get = <T,>(path: string, query?: Query, signal?: AbortSignal) => api<T>(path, { query, signal });
export const post = <T,>(path: string, body?: unknown) => api<T>(path, { method: 'POST', body });
export const put = <T,>(path: string, body?: unknown) => api<T>(path, { method: 'PUT', body });
export const patch = <T,>(path: string, body?: unknown) => api<T>(path, { method: 'PATCH', body });
export const del = <T,>(path: string) => api<T>(path, { method: 'DELETE' });
export const upload = <T,>(path: string, form: FormData) => api<T>(path, { method: 'POST', form });

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
