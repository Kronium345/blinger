import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { AuthSession } from '@/api';

// Sessions (including the rotating refresh token) live only in SecureStore
// (Keychain / Keystore), never AsyncStorage. Web has no secure store, so the web
// preview keeps the session in memory and signs out on reload.

const KEY = 'blinger.session.v1';
const secureStoreAvailable = Platform.OS !== 'web';
let memory: AuthSession | null = null;

function isSession(value: unknown): value is AuthSession {
  const v = value as Partial<AuthSession> | null;
  return !!v && typeof v.accessToken === 'string' && typeof v.refreshToken === 'string' && typeof v.userId === 'string';
}

/** Session restore never holds the splash longer than this; on timeout the member starts signed out. */
export const LOAD_SESSION_TIMEOUT_MS = 4000;

export async function loadSession(timeoutMs = LOAD_SESSION_TIMEOUT_MS): Promise<AuthSession | null> {
  if (!secureStoreAvailable) return memory;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    return await Promise.race([readStoredSession(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function readStoredSession(): Promise<AuthSession | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveSession(session: AuthSession) {
  if (!secureStoreAvailable) {
    memory = session;
    return;
  }
  await SecureStore.setItemAsync(KEY, JSON.stringify(session));
}

export async function clearSession() {
  memory = null;
  if (secureStoreAvailable) await SecureStore.deleteItemAsync(KEY);
}
