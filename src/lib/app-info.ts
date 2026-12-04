/** Public facts about Blinger used by the support, privacy and deletion pages and the store listing. */
export const APP_NAME = 'Blinger';
export const SUPPORT_EMAIL = 'awolowodaniel@yahoo.ie';
export const PRIVACY_POLICY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_URL || 'https://www.privacypolicies.com/live/bdba32b0-2ba9-4400-8fc1-1ee01f64c6e2';
export const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL || null;

/** A mailto: link with an encoded subject. */
export const supportMailto = (subject: string) => `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
