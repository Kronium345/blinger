import type { AuthSession } from '@/api';

/** The native Google Sign-In SDK has no web build in this setup; the web preview hides the button. */
export function useGoogleSignIn() {
  return {
    isAvailable: false,
    isSigningIn: false,
    signIn: async (): Promise<AuthSession | null> => null,
    reauthenticate: async (): Promise<string | null> => null,
  };
}
