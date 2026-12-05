import type { PhotoFile } from '@/api';

/** The longest edge sent to the server; it re-encodes again at 1600 px. */
export const UPLOAD_MAX_EDGE = 2048;

/** Size that fits inside `max` on both sides without enlarging. */
export function fitWithin(width: number, height: number, max = UPLOAD_MAX_EDGE): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: max, height: max };
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Turns a picked or captured image (HEIC, PNG, huge JPEG…) into a JPEG of at most 2048 px, so uploads
 * stay small and every server sees the same format. Decoding is capped so large photos don't use
 * much memory. Re-encoding here also drops most metadata; the server removes the rest.
 */
export async function preparePhoto(uri: string, width: number, height: number): Promise<PhotoFile> {
  const target = fitWithin(width, height);
  // Loaded on first use: a development build made before this native module existed still starts.
  const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
  const context = ImageManipulator.manipulate(uri, { maxWidth: UPLOAD_MAX_EDGE, maxHeight: UPLOAD_MAX_EDGE });
  if (width > 0 && height > 0 && (target.width !== width || target.height !== height)) {
    context.resize({ width: target.width, height: null });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  context.release();
  image.release();
  return { uri: saved.uri, name: `photo-${Date.now()}.jpg`, type: 'image/jpeg' };
}
