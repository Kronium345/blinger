import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import type { AuthSession } from '@/api';

import { useSession } from './session-provider';

/**
 * Sign in with Apple (iOS). Adapted from oq-agile-athletes/hooks/useAppleSignIn.native.ts.
 * Apple returns an identity token; the backend verifies it against Apple's public keys and
 * returns a Blinger session. In Phase 1 the mock API accepts it without verification.
 * Apple only shares name and email on the first sign-in; the backend must store them then.
 */
export function useAppleSignIn() {
  const { api, signIn: storeSession } = useSession();
  const [isAvailable, setIsAvailable] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AppleAuthentication.isAvailableAsync()
      .then(setIsAvailable)
      .catch(() => setIsAvailable(false));
  }, []);

  /** A fresh Apple identity token, or null when the user cancelled. */
  const identityToken = async (): Promise<string | null> => {
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) throw new Error('Apple did not return an identity token.');
      return credential.identityToken;
    } catch (error) {
      if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
      throw error instanceof Error ? error : new Error('Apple sign-in failed.');
    }
  };

  /** Resolves with the session, or null when the user cancelled. */
  const signIn = async (): Promise<AuthSession | null> => {
    setIsSigningIn(true);
    try {
      const token = await identityToken();
      if (!token) return null;
      const session = await api.auth.signInWithProvider('apple', token);
      await storeSession(session);
      return session;
    } finally {
      setIsSigningIn(false);
    }
  };

  /** Re-auth for sensitive actions (account deletion): a fresh token, no new session. */
  const reauthenticate = identityToken;

  return { isAvailable, isSigningIn, signIn, reauthenticate };
}
