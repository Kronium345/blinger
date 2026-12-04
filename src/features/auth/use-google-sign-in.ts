import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import type { AuthSession } from '@/api';

import { useSession } from './session-provider';

/**
 * Google Sign-In (iOS + Android). Adapted from oq-agile-athletes/hooks/useGoogleSignIn.native.ts.
 *
 * `@react-native-google-signin/google-signin` is a native module that Expo Go does not
 * include, so it is imported lazily and the button stays hidden in Expo Go. Use a
 * development build (`npx expo run:android|ios` or `eas build --profile development`).
 *
 * Needs EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (Android ID token audience) and, on iOS,
 * EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID. Both are public OAuth client IDs, not secrets.
 * The backend verifies the ID token's signature and audience.
 */
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const configured = !inExpoGo && !!webClientId && (Platform.OS !== 'ios' || !!iosClientId);

type GoogleModule = typeof import('@react-native-google-signin/google-signin');
let modulePromise: Promise<GoogleModule> | null = null;

function loadGoogle() {
  modulePromise ??= import('@react-native-google-signin/google-signin').then((mod) => {
    mod.GoogleSignin.configure({ webClientId, iosClientId, offlineAccess: false });
    return mod;
  });
  return modulePromise;
}

export function useGoogleSignIn() {
  const { api, signIn: storeSession } = useSession();
  const [isAvailable, setIsAvailable] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    if (!configured) {
      if (__DEV__ && !inExpoGo) {
        console.info('[google-sign-in] Hidden: set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (and _IOS_CLIENT_ID on iOS).');
      }
      return;
    }
    loadGoogle()
      .then(() => setIsAvailable(true))
      .catch(() => setIsAvailable(false));
  }, []);

  /** A fresh Google ID token, or null when the user cancelled. */
  const idTokenFromPicker = async (): Promise<string | null> => {
    try {
      const { GoogleSignin, isErrorWithCode, isCancelledResponse, statusCodes } = await loadGoogle();
      if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      // Always show the account picker rather than silently reusing the last account.
      await GoogleSignin.signOut().catch(() => null);

      let response;
      try {
        response = await GoogleSignin.signIn();
      } catch (error) {
        if (isErrorWithCode(error)) {
          if (error.code === statusCodes.SIGN_IN_CANCELLED) return null;
          if (error.code === statusCodes.IN_PROGRESS) throw new Error('Sign-in is already in progress.');
          if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new Error('Google Play Services are not available.');
        }
        throw error;
      }
      if (isCancelledResponse(response)) return null;

      const idToken = response.data.idToken;
      if (!idToken) throw new Error('Google did not return an ID token. Check EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.');
      return idToken;
    } catch (error) {
      throw error instanceof Error ? error : new Error('Google sign-in failed.');
    }
  };

  /** Resolves with the session, or null when the user cancelled. */
  const signIn = async (): Promise<AuthSession | null> => {
    setIsSigningIn(true);
    try {
      const idToken = await idTokenFromPicker();
      if (!idToken) return null;
      const session = await api.auth.signInWithProvider('google', idToken);
      await storeSession(session);
      return session;
    } finally {
      setIsSigningIn(false);
    }
  };

  /** Re-auth for sensitive actions (account deletion): a fresh token, no new session. */
  const reauthenticate = idTokenFromPicker;

  return { isAvailable, isSigningIn, signIn, reauthenticate };
}
