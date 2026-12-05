import { ApiError, EMAIL_CODE_LENGTH } from '@/api';

/** Seconds before "Send a new code" is offered again (the server also limits sends per address). */
export const RESEND_AFTER_S = 30;

/** A light check only: the server decides. Catches typos like a missing @ or domain. */
export function looksLikeEmail(value: string): boolean {
  const v = value.trim();
  return v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

/** Keeps digits only, up to the code length (pasting "123 456" works). */
export function cleanCode(value: string): string {
  return value.replace(/\D/g, '').slice(0, EMAIL_CODE_LENGTH);
}

export function isCompleteCode(value: string): boolean {
  return value.length === EMAIL_CODE_LENGTH;
}

/** Plain-language messages for the email sign-in errors. */
export function emailSignInError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'INVALID_CODE':
        return 'That code is wrong or has expired. Check it, or send a new one.';
      case 'CODE_ATTEMPTS':
        return 'Too many wrong tries. Send a new code and try again.';
      case 'RATE_LIMITED':
        return 'Too many attempts. Please wait a few minutes and try again.';
      case 'VALIDATION_ERROR':
        return 'Check the email address and try again.';
      case 'FEATURE_DISABLED':
        return 'Email sign-in isn’t available right now. Try Apple or Google.';
      case 'ACCOUNT_DISABLED':
        return 'This account has been closed.';
      case 'NETWORK':
        return 'You seem to be offline. Check your connection and try again.';
    }
  }
  return 'Something went wrong. Please try again.';
}
