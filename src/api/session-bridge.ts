import type { AuthSession } from './types';

/**
 * The tokens the API clients send, shared with the session provider. The HTTP client refreshes
 * through here; the session provider listens so it can persist a rotated session or sign out
 * when the server ends it.
 */
export type SessionEvent = { type: 'refreshed'; session: AuthSession } | { type: 'expired' };

let current: Pick<AuthSession, 'accessToken' | 'refreshToken'> | null = null;
const listeners = new Set<(event: SessionEvent) => void>();

export const sessionBridge = {
  accessToken: () => current?.accessToken ?? null,
  refreshToken: () => current?.refreshToken ?? null,
  set(session: Pick<AuthSession, 'accessToken' | 'refreshToken'> | null) {
    current = session ? { accessToken: session.accessToken, refreshToken: session.refreshToken } : null;
  },
  emit(event: SessionEvent) {
    if (event.type === 'refreshed') this.set(event.session);
    else current = null;
    for (const listener of listeners) listener(event);
  },
  subscribe(listener: (event: SessionEvent) => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
