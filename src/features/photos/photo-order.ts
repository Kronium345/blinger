import { canBeMainPhoto, type MyPhoto } from '@/api';

/** Moves one photo a step earlier (-1) or later (+1); the same list when it can't move. */
export function moveId(ids: string[], id: string, step: -1 | 1): string[] {
  const from = ids.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

/** Whether a move keeps a photo that can be the main one in slot 1 (photos 2–6 can be anything). */
export function canMovePhoto(photos: Pick<MyPhoto, 'id' | 'faceCheck'>[], id: string, step: -1 | 1): boolean {
  const ids = photos.map((p) => p.id);
  const next = moveId(ids, id, step);
  if (next === ids) return false;
  if (next[0] === ids[0]) return true;
  const first = photos.find((p) => p.id === next[0]);
  return !!first && canBeMainPhoto(first);
}

/** Other members see none of the photos: photo 1 doesn't show just one face (after a delete). */
export const photosHiddenFromOthers = (photos: Pick<MyPhoto, 'faceCheck'>[]) => !!photos[0] && !canBeMainPhoto(photos[0]);
