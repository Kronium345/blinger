import type { SwipeDecision } from '@/api';

// Pure worklets for the swipe deck, kept apart so they can be unit tested.
// Gesture technique informed by VadimNotJustDev/TinderClone (MIT, © 2021 Vadim Savin,
// see THIRD_PARTY_NOTICES.md); rewritten for Reanimated 4 + Gesture Handler 3 with
// velocity projection instead of a distance-only threshold.

/** Fraction of screen width the card must (be projected to) travel to commit. */
export const COMMIT_FRACTION = 0.28;
/** Max card tilt in degrees at one screen width of travel. */
export const MAX_ROTATION_DEG = 12;

/**
 * Where a flick would come to rest if it kept decelerating (Apple's decay form).
 * Lets a short fast flick commit and a slow long drag snap back.
 */
export function project(velocity: number, decelerationRate = 0.998) {
  'worklet';
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** The decision a released drag commits to, or null to snap back. */
export function resolveSwipe(translationX: number, velocityX: number, screenWidth: number): SwipeDecision | null {
  'worklet';
  const landing = translationX + project(velocityX);
  const threshold = screenWidth * COMMIT_FRACTION;
  if (landing > threshold) return 'like';
  if (landing < -threshold) return 'pass';
  return null;
}

/** Card tilt for a horizontal offset, in degrees. */
export function rotationFor(translationX: number, screenWidth: number) {
  'worklet';
  const ratio = Math.max(-1, Math.min(1, translationX / screenWidth));
  return ratio * MAX_ROTATION_DEG;
}
