/**
 * Instant feedback that mirrors the server's checks (api-blinger `text-guards.ts`). The server is the
 * authority; it also applies a blocklist that the app does not ship.
 */
const URL_PATTERN = /(https?:\/\/|www\.)|\b[a-z0-9-]+\.(com|co|uk|net|org|io|me|app|ly|gg|tv|link|xyz|info|biz|page)\b/i;
const HANDLE_PATTERN = /(^|[^\p{L}\p{N}])@[\p{L}\p{N}_.]{2,}/u;
const PHONE_PATTERN = /(?:\+?\d[\s().-]{0,2}){9,}/;

export const CONTACT_DETAILS_MESSAGE = 'Keep links, usernames and phone numbers off your profile. Chat once you match.';

export function containsContactInfo(text: string): boolean {
  return URL_PATTERN.test(text) || HANDLE_PATTERN.test(text) || PHONE_PATTERN.test(text);
}

const DISPLAY_NAME_PATTERN = /^\p{L}(?:[\p{L}\p{M} '’-]*[\p{L}\p{M}])?$/u;

export function displayNameError(raw: string, limits: { min: number; max: number }): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < limits.min) return `Enter at least ${limits.min} letters.`;
  if (name.length > limits.max) return `Keep it to ${limits.max} characters.`;
  if (!DISPLAY_NAME_PATTERN.test(name)) return 'Use letters, spaces, apostrophes or hyphens.';
  if (containsContactInfo(name)) return CONTACT_DETAILS_MESSAGE;
  return null;
}

export function freeTextError(text: string, max: number): string | null {
  if (text.trim().length > max) return `Keep it to ${max} characters.`;
  if (containsContactInfo(text)) return CONTACT_DETAILS_MESSAGE;
  return null;
}
