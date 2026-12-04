import { ApiError } from '@/api';

/** Plain-language Spark Coach errors; `upgrade` when Plus would actually help. */
export function coachErrorMessage(error: unknown): { message: string; upgrade: boolean } {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'AI_QUOTA':
        return { message: 'You’ve used this month’s Spark Coach requests. They reset on the 1st (UTC).', upgrade: true };
      case 'AI_DAILY_QUOTA':
        return { message: 'That’s today’s Spark Coach limit. More tomorrow (UTC).', upgrade: false };
      case 'PLUS_REQUIRED':
        return { message: 'This tool is part of Blinger Plus.', upgrade: true };
      case 'VALIDATION':
        return { message: error.message || 'Please check what you wrote and try again.', upgrade: false };
      case 'AI_UNAVAILABLE':
        return { message: 'Spark Coach is resting just now. Nothing was charged. Try again later.', upgrade: false };
    }
  }
  return { message: 'That didn’t work. Nothing was charged. Please try again.', upgrade: false };
}
