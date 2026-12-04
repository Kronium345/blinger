import type { AuthSession } from '@/api';

/** Sign in with Apple is iOS-only in Phase 1; the web preview hides the button. */
export function useAppleSignIn() {
  return {
    isAvailable: false,
    isSigningIn: false,
    signIn: async (): Promise<AuthSession | null> => null,
    reauthenticate: async (): Promise<string | null> => null,
  };
}
