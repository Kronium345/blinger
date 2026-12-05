import { ApiError } from '@/api';

import { photoErrorMessage } from '../photo-errors';
import { canMovePhoto, moveId, photosHiddenFromOthers } from '../photo-order';
import { takePhotoStep, queuePhotoStep } from '../photo-step';
import { fitWithin } from '../prepare-photo';

jest.mock('expo-image-manipulator', () => ({ ImageManipulator: {}, SaveFormat: { JPEG: 'jpeg' } }));

describe('photo helpers', () => {
  it('fits large photos inside 2048 px and never enlarges', () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 2048, height: 1536 });
    expect(fitWithin(3000, 6000)).toEqual({ width: 1024, height: 2048 });
    expect(fitWithin(1200, 900)).toEqual({ width: 1200, height: 900 });
  });

  it('explains server refusals in plain language', () => {
    expect(photoErrorMessage(new ApiError('x', 409, 'PHOTO_LIMIT'))).toMatch(/up to 6 photos/);
    expect(photoErrorMessage(new ApiError('x', 400, 'IMAGE_TOO_SMALL'))).toMatch(/400 pixels/);
    expect(photoErrorMessage(new Error('boom'))).toMatch(/try again/);
    expect(photoErrorMessage(new ApiError('x', 422, 'MAIN_PHOTO_FACE', { found: 'none' }))).toMatch(/couldn’t find a clear face/);
    expect(photoErrorMessage(new ApiError('x', 422, 'MAIN_PHOTO_FACE', { found: 'multiple' }))).toMatch(/just you/);
    expect(photoErrorMessage(new ApiError('x', 503, 'FACE_CHECK_UNAVAILABLE'))).toMatch(/Try again in a moment/);
  });

  it('offers the photos step once after onboarding', () => {
    expect(takePhotoStep()).toBe(false);
    queuePhotoStep();
    expect(takePhotoStep()).toBe(true);
    expect(takePhotoStep()).toBe(false);
  });
});

describe('moveId', () => {
  it('swaps with a neighbour and stays put at the ends', () => {
    expect(moveId(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(moveId(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b']);
    const ids = ['a', 'b'];
    expect(moveId(ids, 'a', -1)).toBe(ids);
    expect(moveId(ids, 'b', 1)).toBe(ids);
  });
});

describe('main photo rule', () => {
  const photos = [
    { id: 'a', faceCheck: 'solo' as const },
    { id: 'b', faceCheck: 'multiple' as const },
    { id: 'c', faceCheck: 'unchecked' as const },
  ];
  it('never moves a photo without just one face into slot 1', () => {
    expect(canMovePhoto(photos, 'b', -1)).toBe(false); // into slot 1
    expect(canMovePhoto(photos, 'a', 1)).toBe(false); // would put b first
    expect(canMovePhoto(photos, 'b', 1)).toBe(true); // slots 2–6 take anything
    expect(canMovePhoto(photos, 'c', -1)).toBe(true);
    expect(canMovePhoto(photos, 'a', -1)).toBe(false); // already first
  });

  it('knows when others see no photos', () => {
    expect(photosHiddenFromOthers(photos)).toBe(false);
    expect(photosHiddenFromOthers([{ faceCheck: 'none' }])).toBe(true);
    expect(photosHiddenFromOthers([])).toBe(false);
  });
});
