import type { MyProfile, ProfileLimits } from '@/api';

import { containsContactInfo } from './profile-text';

export const normaliseTag = (raw: string) => raw.normalize('NFC').trim().replace(/\s+/g, ' ');
export const tagKey = (raw: string) => normaliseTag(raw).toLocaleLowerCase('en-GB');

const CUSTOM_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} &-]*$/u;

/** Why a custom tag can't be added, or null. `taken` holds everything already chosen. */
export function customTagError(raw: string, taken: string[], limits: ProfileLimits['customInterests']): string | null {
  const tag = normaliseTag(raw);
  if (tag.length < limits.minLength || tag.length > limits.maxLength) {
    return `Use ${limits.minLength}–${limits.maxLength} characters.`;
  }
  if (!CUSTOM_PATTERN.test(tag)) return 'Use letters, numbers, spaces, & or -.';
  if (containsContactInfo(tag)) return 'No links, usernames or phone numbers.';
  if (taken.some((t) => tagKey(t) === tagKey(tag))) return 'You’ve already added that.';
  return null;
}

/** If a typed tag is already on the curated list, return that entry so it's selected instead. */
export function curatedMatch(raw: string, curated: string[]): string | null {
  return curated.find((c) => tagKey(c) === tagKey(raw)) ?? null;
}

export function interestCountError(total: number, limits: ProfileLimits['interests']): string | null {
  if (total < limits.min) return `Pick at least ${limits.min} (${total} so far).`;
  if (total > limits.max) return `Pick up to ${limits.max}.`;
  return null;
}

/** Everything the member listed, for Common Ground and Spark Coach. */
export const allInterests = (p: Pick<MyProfile, 'interests' | 'customInterests'>) => [...p.interests, ...p.customInterests];
