import { ApiError, EMAIL_CODE_LENGTH, PASSWORD_MAX, PASSWORD_MIN } from '@/api';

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

/** Length only (as on the server); null when fine. Spaces count and are kept. */
export function passwordError(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters. A short phrase works well.`;
  if (password.length > PASSWORD_MAX) return `Use ${PASSWORD_MAX} characters or fewer.`;
  return null;
}

/** Plain-language messages for the email account errors. */
export function emailSignInError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'INVALID_CREDENTIALS':
        return 'Wrong email or password.';
      case 'TOO_MANY_ATTEMPTS':
        return 'Too many wrong passwords. Wait 15 minutes, or reset your password.';
      case 'INVALID_CODE':
        return 'That code is wrong or has expired. Check it, or send a new one.';
      case 'CODE_ATTEMPTS':
        return 'Too many wrong tries. Send a new code and try again.';
      case 'RATE_LIMITED':
        return 'Too many attempts. Please wait a few minutes and try again.';
      case 'VALIDATION_ERROR':
        return 'Check your email address and password, then try again.';
      case 'FEATURE_DISABLED':
        return 'Email accounts aren’t available right now. Try Apple or Google.';
      case 'ACCOUNT_DISABLED':
        return 'This account has been closed.';
      case 'NETWORK':
        return 'You seem to be offline. Check your connection and try again.';
    }
  }
  return 'Something went wrong. Please try again.';
}
