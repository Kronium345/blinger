import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, demoApi, setAccessToken, type AuthSession, type BlingerApi } from '@/api';

import { clearSession, loadSession, saveSession } from './session-storage';

type SessionContextValue = {
  /** `loading` until the stored session has been read. */
  status: 'loading' | 'signed-out' | 'signed-in';
  session: AuthSession | null;
  /** The backend for this session: fixtures for demo sessions, otherwise the configured API. */
  api: BlingerApi;
  signIn: (session: AuthSession) => Promise<void>;
  signOut: () => Promise<void>;
  /** DELETE /users/me, then clears everything local. `providerToken` is the re-auth token. */
  deleteAccount: (providerToken?: string) => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<SessionContextValue['status']>('loading');
  const [session, setSession] = useState<AuthSession | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadSession()
      .catch(() => null)
      .then((stored) => {
        if (cancelled) return;
        setAccessToken(stored?.accessToken ?? null);
        setSession(stored);
        setStatus(stored ? 'signed-in' : 'signed-out');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (next: AuthSession) => {
    await saveSession(next);
    setAccessToken(next.accessToken);
    setSession(next);
    setStatus('signed-in');
  }, []);

  const signOut = useCallback(async () => {
    const backend = session?.isDemo ? demoApi : api;
    await backend.auth.signOut().catch(() => {
      // Signing out locally must always succeed, even offline.
    });
    await clearSession();
    setAccessToken(null);
    queryClient.clear();
    setSession(null);
    setStatus('signed-out');
  }, [queryClient, session?.isDemo]);

  const deleteAccount = useCallback(
    async (providerToken?: string) => {
      const backend = session?.isDemo ? demoApi : api;
      // Throws on failure so the screen can say so; nothing local is cleared until it succeeds.
      await backend.users.deleteMe({ providerToken });
      // The server has revoked every session, so there is nothing to sign out of remotely.
      await clearSession();
      setAccessToken(null);
      queryClient.clear();
      setSession(null);
      setStatus('signed-out');
    },
    [queryClient, session?.isDemo],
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
