import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { api, demoApi, sessionBridge, setCurrentProvider, type AuthSession, type BlingerApi } from '@/api';

import { clearSession, loadSession, saveSession } from './session-storage';

type SessionContextValue = {
  /** `loading` until the stored session has been read. */
  status: 'loading' | 'signed-out' | 'signed-in';
  session: AuthSession | null;
  /** The backend for this session: fixtures for demo sessions, otherwise the configured API. */
  api: BlingerApi;
  signIn: (session: AuthSession) => Promise<void>;
  signOut: () => Promise<void>;
  /**
   * DELETE /users/me, then clears everything local. For Apple/Google sessions pass a fresh provider
   * ID token: it starts a new session first, because deletion needs a sign-in from the last 10 minutes.
   */
  deleteAccount: (providerToken?: string) => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

function useActivate() {
  return useCallback((next: AuthSession | null) => {
    sessionBridge.set(next);
    if (next && next.provider !== 'demo') setCurrentProvider(next.provider);
  }, []);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const activate = useActivate();
  const [status, setStatus] = useState<SessionContextValue['status']>('loading');
  const [session, setSession] = useState<AuthSession | null>(null);
  const sessionRef = useRef<AuthSession | null>(null);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const clearLocal = useCallback(async () => {
    await clearSession();
    activate(null);
    queryClient.clear();
    setSession(null);
    setStatus('signed-out');
  }, [activate, queryClient]);

  useEffect(() => {
    let cancelled = false;
    loadSession()
      .catch(() => null)
      .then((stored) => {
        if (cancelled) return;
        activate(stored);
        setSession(stored);
        setStatus(stored ? 'signed-in' : 'signed-out');
      });
    return () => {
      cancelled = true;
    };
  }, [activate]);

  // The HTTP client rotates tokens on its own; persist each rotation, and sign out when the server
  // ends the session (refresh token revoked, reused or expired).
  useEffect(
    () =>
      sessionBridge.subscribe((event) => {
        const current = sessionRef.current;
        if (!current || current.isDemo) return;
        if (event.type === 'refreshed') {
          // The server's session doesn't carry the provider or the email: keep them from before.
          const next = { ...event.session, provider: current.provider, ...(current.email ? { email: current.email } : {}) };
          setSession(next);
          saveSession(next).catch(() => {});
        } else {
          clearLocal().catch(() => {});
        }
      }),
    [clearLocal],
  );

  const signIn = useCallback(
    async (next: AuthSession) => {
      await saveSession(next);
      activate(next);
      setSession(next);
      setStatus('signed-in');
    },
    [activate],
  );

  const signOut = useCallback(async () => {
    const backend = session?.isDemo ? demoApi : api;
    await backend.auth.signOut(session?.refreshToken).catch(() => {
      // Signing out locally must always succeed, even offline.
    });
    await clearLocal();
  }, [clearLocal, session]);

  const deleteAccount = useCallback(
    async (providerToken?: string) => {
      const backend = session?.isDemo ? demoApi : api;
      if (session && !session.isDemo && session.provider !== 'demo' && providerToken) {
        // A fresh sign-in satisfies the server's recent-auth check for deletion.
        if (session.provider === 'apple' || session.provider === 'google') {
          await signIn(await api.auth.signInWithProvider(session.provider, providerToken));
        }
      }
      // Throws on failure so the screen can say so; nothing local is cleared until it succeeds.
      await backend.users.deleteMe();
      // The server has ended every session, so there is nothing to sign out of remotely.
      await clearLocal();
    },
    [clearLocal, session, signIn],
  );

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      session,
      api: session?.isDemo ? demoApi : api,
      signIn,
      signOut,
      deleteAccount,
    }),
    [status, session, signIn, signOut, deleteAccount],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>.');
  return value;
}
