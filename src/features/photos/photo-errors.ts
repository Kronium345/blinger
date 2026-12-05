import { ApiError, PHOTO_LIMIT } from '@/api';

/** Plain-language message for an upload or edit that failed. */
export function photoErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong with that photo. Please try again.';
  switch (error.code) {
    case 'INVALID_IMAGE':
    case 'UNSUPPORTED_MEDIA_TYPE':
      return 'That file isn’t a photo we can use. Try a JPEG, PNG or HEIC photo.';
    case 'IMAGE_TOO_SMALL':
      return 'That photo is too small. Use one at least 400 pixels on each side.';
    case 'PAYLOAD_TOO_LARGE':
      return 'That photo is too large. Photos can be up to 10 MB.';
    case 'PHOTO_LIMIT':
      return `You can have up to ${PHOTO_LIMIT} photos. Delete one to add another.`;
    case 'RATE_LIMITED':
      return 'You’ve added a lot of photos recently. Please try again later.';
    case 'FEATURE_DISABLED':
      return 'Photos aren’t available right now. Please try again later.';
    default:
      return error.message;
  }
}
