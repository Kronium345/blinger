import { ApiError, PHOTO_LIMIT, canBeMainPhoto, type MyPhoto, type PhotoFile } from '../types';

/**
 * Mock photos: only the member's own uploads, kept in memory as the local file URI the picker or
 * camera already wrote (nothing is copied). Same limit, retry and error rules as api-blinger.
 * The mock can't run the face model, so every upload counts as one clear face (`solo`); the main
 * photo rules still apply to photos given another `faceCheck` (tests). Fixture members keep their art.
 */
export function createPhotoStore() {
  const byUser = new Map<string, MyPhoto[]>();
  let counter = 0;
  const list = (userId: string) => byUser.get(userId) ?? [];
  const relabel = (photos: MyPhoto[], name: string) => photos.map((p, i) => ({ ...p, alt: `Photo ${i + 1} of ${name}` }));

  return {
    list: (userId: string) => list(userId),
    upload(userId: string, name: string, file: PhotoFile): MyPhoto {
      if (file.type !== 'image/jpeg' || !file.uri) throw new ApiError('That file is not a photo we can use.', 400, 'INVALID_IMAGE');
      const photos = list(userId);
      if (photos.length >= PHOTO_LIMIT) throw new ApiError(`You can have up to ${PHOTO_LIMIT} photos.`, 409, 'PHOTO_LIMIT');
      const photo: MyPhoto = {
        id: `mock-photo-${++counter}`,
        url: file.uri,
        thumbUrl: file.uri,
        alt: '',
        status: 'visible',
        faceCheck: 'solo',
        width: 1600,
        height: 1600,
      };
      const next = relabel([...photos, photo], name);
      byUser.set(userId, next);
      return next[next.length - 1]!;
    },
    reorder(userId: string, name: string, photoIds: string[]): MyPhoto[] {
      const photos = list(userId);
      const byId = new Map(photos.map((p) => [p.id, p]));
      if (photoIds.length !== photos.length || new Set(photoIds).size !== photoIds.length || !photoIds.every((id) => byId.has(id))) {
        throw new ApiError('Send every one of your photo ids, once each.', 400, 'VALIDATION_ERROR');
      }
      const first = byId.get(photoIds[0]!)!;
      if (first.id !== photos[0]?.id && !canBeMainPhoto(first)) {
        throw new ApiError('Your main photo needs to show just you.', 422, 'MAIN_PHOTO_FACE', {
          found: first.faceCheck === 'multiple' ? 'multiple' : 'none',
        });
      }
      const next = relabel(
        photoIds.map((id) => byId.get(id)!),
        name,
      );
      byUser.set(userId, next);
      return next;
    },
    remove(userId: string, name: string, photoId: string) {
      const photos = list(userId);
      if (!photos.some((p) => p.id === photoId)) throw new ApiError('This photo was not found.', 404, 'NOT_FOUND');
      let rest = photos.filter((p) => p.id !== photoId);
      // Main photo gone: the first solo photo moves up, as on the server.
      if (rest[0] && !canBeMainPhoto(rest[0])) {
        const next = rest.find((p) => p.faceCheck === 'solo');
        if (next) rest = [next, ...rest.filter((p) => p !== next)];
      }
      byUser.set(userId, relabel(rest, name));
    },
    forget(userId: string) {
      byUser.delete(userId);
    },
  };
}

export type PhotoStore = ReturnType<typeof createPhotoStore>;
