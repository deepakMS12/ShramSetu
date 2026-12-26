import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError, api, ensureSession, get, isTemporary, onSignedOut, post, tokens } from '@/lib/api';
import type { Session, User } from '@/lib/types';

/** 'unavailable': there is a saved session, but the server could not be asked about it right now. */
type Status = 'loading' | 'signedIn' | 'signedOut' | 'unavailable';

interface AuthValue {
  status: Status;
  user: User | null;
  /** Signs in with a password. `id` is an email or a mobile number. */
  signInWithPassword: (id: string, password: string) => Promise<void>;
  sendEmailCode: (email: string) => Promise<void>;
  signInWithEmailCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Tries again to restore the saved session (after 'unavailable'). */
  retry: () => void;
  /** Puts the saved profile in place, so the header and the rest of the panel update at once. */
  updateUser: (u: User) => void;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Only admins and employers use this panel. Workers use the mobile app. */
function allowed(user: User) {
  if (user.role === 'admin' || user.role === 'company') return;
  throw new ApiError(403, 'This panel is for admins and employers. Workers, please use the Shram Setu mobile app.');
}

const isEmail = (s: string) => s.includes('@');
const phoneOf = (s: string) => {
  const d = s.replace(/\D/g, '');
  return d.length === 10 ? `+91${d}` : d.length === 12 && d.startsWith('91') ? `+${d}` : s.trim();
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>(tokens.hasSession() ? 'loading' : 'signedOut');
  const [user, setUser] = useState<User | null>(null);
  const [attempt, setAttempt] = useState(0);
  const qc = useQueryClient();

  const finish = useCallback((s: Session) => {
    allowed(s.user);
    tokens.set(s.accessToken, s.refreshToken);
    setUser(s.user);
    setStatus('signedIn');
  }, []);

  const reset = useCallback(() => {
    tokens.clear();
    qc.clear();
    setUser(null);
    setStatus('signedOut');
  }, [qc]);

  const retry = useCallback(() => { setStatus('loading'); setAttempt((n) => n + 1); }, []);

  // Restore the session after a reload. Only a refused session goes to the login page; when the server is busy or
  // out of reach the session is kept and tried again.
  useEffect(() => {
    if (!tokens.hasSession()) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = (ms: number) => {
      setStatus('unavailable');
      timer = setTimeout(retry, Math.min(120_000, Math.max(15_000, ms)));
    };
    (async () => {
      try {
        const session = await ensureSession();
        if (!live) return;
        if (session.state === 'unavailable') { later(session.retryAfterMs); return; }
        if (session.state === 'expired') { reset(); return; }
        const me = await get<User>('/auth/me');
        allowed(me);
        if (live) { setUser(me); setStatus('signedIn'); }
      } catch (e) {
        if (!live) return;
        if (isTemporary(e)) later(0); else reset();
      }
    })();
    return () => { live = false; clearTimeout(timer); };
  }, [reset, retry, attempt]);

  useEffect(() => onSignedOut(reset), [reset]);

  const value = useMemo<AuthValue>(() => ({
    status,
    user,
    async signInWithPassword(id, password) {
      const body = isEmail(id) ? { email: id.trim().toLowerCase(), password } : { phone: phoneOf(id), password };
      finish(await post<Session>('/auth/password/login', body));
    },
    async sendEmailCode(email) {
      // purpose 'login' refuses emails without an account, so the panel never creates one.
      await post('/auth/email/send', { email: email.trim().toLowerCase(), purpose: 'login' });
    },
    async signInWithEmailCode(email, code) {
      finish(await post<Session>('/auth/email/verify', { email: email.trim().toLowerCase(), code: code.trim(), role: 'company' }));
    },
    async signOut() {
      try { await api('/auth/logout', { method: 'POST', body: { refreshToken: tokens.refreshToken() } }); } catch { /* signed out locally anyway */ }
      reset();
    },
    retry,
    updateUser(u) {
      setUser((prev) => (prev ? { ...prev, ...u, role: prev.role } : prev));
    },
  }), [status, user, finish, reset, retry]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const v = useContext(AuthContext);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}
