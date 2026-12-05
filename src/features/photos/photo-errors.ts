import { ApiError, PHOTO_LIMIT, mainPhotoFaceFound } from '@/api';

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
    case 'MAIN_PHOTO_FACE':
      return mainPhotoFaceFound(error) === 'multiple'
        ? 'Your main photo needs to show just you. You can add this one as another photo once you have a main photo.'
        : 'We couldn’t find a clear face. Your main photo needs to show just you, face visible.';
    case 'FACE_CHECK_UNAVAILABLE':
      return 'We couldn’t check this photo just now. Try again in a moment.';
    case 'FEATURE_DISABLED':
      return 'Photos aren’t available right now. Please try again later.';
    default:
      return error.message;
  }
}
