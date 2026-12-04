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

export async function loadSession(): Promise<AuthSession | null> {
  if (!secureStoreAvailable) return memory;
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
