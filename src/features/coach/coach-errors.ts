import { ApiError, quotaDetails } from '@/api';

/** Plain-language Spark Coach errors from api-blinger's codes; `upgrade` when Plus would actually help. */
export function coachErrorMessage(error: unknown, { isPlus = false }: { isPlus?: boolean } = {}): { message: string; upgrade: boolean } {
  const quota = quotaDetails(error);
  if (quota) {
    return quota.window === 'monthly'
      ? { message: 'You’ve used this month’s Spark Coach requests. They reset on the 1st (UTC).', upgrade: !isPlus }
      : { message: 'That’s today’s Spark Coach limit. More tomorrow (UTC).', upgrade: false };
  }
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'PLUS_REQUIRED':
        return { message: 'This tool is part of Blinger Plus.', upgrade: true };
      case 'VALIDATION_ERROR':
        return { message: 'Please check what you wrote and try again (up to 1,000 characters).', upgrade: false };
      case 'CONTENT_REJECTED':
        return { message: 'Spark Coach can’t help with that one. Nothing was charged. Try rephrasing it.', upgrade: false };
      case 'FEATURE_DISABLED':
        return { message: 'Spark Coach is resting just now. Nothing was charged. Try again later.', upgrade: false };
      case 'PREMIUM_STATE_UNAVAILABLE':
        return { message: 'We couldn’t check your plan just now. Nothing was charged. Try again shortly.', upgrade: false };
      case 'REQUEST_IN_PROGRESS':
        return { message: 'Still working on your last request. Give it a moment.', upgrade: false };
      case 'NETWORK':
        return { message: 'You seem to be offline. Nothing was charged.', upgrade: false };
    }
  }
  return { message: 'That didn’t work. Nothing was charged. Please try again.', upgrade: false };
}
