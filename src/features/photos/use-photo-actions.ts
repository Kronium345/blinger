import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { PHOTO_LIMIT, mainPhotoFaceFound, type MyPhoto } from '@/api';
import { useSession } from '@/features/auth/session-provider';
import { showToast } from '@/lib/toast/toast';

import { photoErrorMessage } from './photo-errors';
import { myPhotosKey } from './photo-keys';
import { canMovePhoto, moveId } from './photo-order';
import { preparePhoto } from './prepare-photo';

/**
 * The member's own photos and everything they can do with them. Uploads are prepared on the device
 * (JPEG, at most 2048 px), sent one at a time, and announced to screen readers.
 */
export function usePhotoActions() {
  const { api } = useSession();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const photos = useQuery({ queryKey: myPhotosKey, queryFn: () => api.me.photos.list() });

  const fail = (e: unknown) => {
    const message = photoErrorMessage(e);
    setError(message);
    // The toast also announces it to screen readers; the message stays inline under the grid.
    showToast({ type: 'error', title: mainPhotoFaceFound(e) ? 'Can’t be your main photo' : 'Photo not saved', message });
  };
  const settled = async () => {
    await queryClient.invalidateQueries({ queryKey: myPhotosKey });
    // Profile views include photos; Discover and Matches refetch when next opened.
    await queryClient.invalidateQueries({ queryKey: ['matches'] });
  };

  const upload = useMutation({
    mutationFn: async (source: { uri: string; width: number; height: number }) =>
      api.me.photos.upload(await preparePhoto(source.uri, source.width, source.height)),
    onMutate: () => setError(null),
    onSuccess: (photo) => {
      queryClient.setQueryData<MyPhoto[]>(myPhotosKey, (old) => [...(old ?? []), photo]);
      AccessibilityInfo.announceForAccessibility('Photo added.');
    },
    onError: fail,
    onSettled: settled,
  });

  const reorder = useMutation({
    mutationFn: (ids: string[]) => api.me.photos.reorder(ids),
    onMutate: (ids) => {
      setError(null);
      const previous = queryClient.getQueryData<MyPhoto[]>(myPhotosKey);
      if (previous) {
        const byId = new Map(previous.map((p) => [p.id, p]));
        queryClient.setQueryData(
          myPhotosKey,
          ids.map((id) => byId.get(id)).filter((p): p is MyPhoto => !!p),
        );
      }
      return { previous };
    },
    onSuccess: (next) => queryClient.setQueryData(myPhotosKey, next),
    onError: (e, _ids, context) => {
      if (context?.previous) queryClient.setQueryData(myPhotosKey, context.previous);
      fail(e);
    },
    onSettled: settled,
  });

  const remove = useMutation({
    mutationFn: (photoId: string) => api.me.photos.remove(photoId),
    onMutate: () => setError(null),
    onSuccess: (_void, photoId) => {
      queryClient.setQueryData<MyPhoto[]>(myPhotosKey, (old) => old?.filter((p) => p.id !== photoId));
      AccessibilityInfo.announceForAccessibility('Photo deleted.');
    },
    onError: fail,
    onSettled: settled,
  });

  const list = photos.data ?? [];

  async function pickFromLibrary() {
    setError(null);
    let ImagePicker: typeof import('expo-image-picker');
    try {
      // Loaded on first use, so an app build without this native module still starts.
      ImagePicker = await import('expo-image-picker');
    } catch {
      setError('Update Blinger to the latest version to add photos.');
      AccessibilityInfo.announceForAccessibility('Update Blinger to the latest version to add photos.');
      return;
    }
    // The system photo picker needs no library permission on Android 13+ and iOS 14+.
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
      exif: false,
    });
    const asset = result.canceled ? null : result.assets[0];
    if (asset) upload.mutate({ uri: asset.uri, width: asset.width, height: asset.height });
  }

  function move(photoId: string, step: -1 | 1) {
    const ids = list.map((p) => p.id);
    // Photo 1 must show just you: the buttons are disabled for such moves, this guards screen-reader actions.
    if (!canMovePhoto(list, photoId, step)) {
      AccessibilityInfo.announceForAccessibility('Can’t move there. Your main photo needs to show just you.');
      return;
    }
    const next = moveId(ids, photoId, step);
    if (next !== ids) {
      reorder.mutate(next);
      AccessibilityInfo.announceForAccessibility(`Moved to position ${next.indexOf(photoId) + 1} of ${next.length}.`);
    }
  }

  return {
    photos: list,
    loading: photos.isPending,
    loadError: photos.isError,
    retryLoad: () => photos.refetch(),
    canAdd: list.length < PHOTO_LIMIT,
    uploading: upload.isPending,
    busy: upload.isPending || reorder.isPending || remove.isPending,
    error,
    pickFromLibrary,
    upload: upload.mutate,
    uploadAsync: upload.mutateAsync,
    move,
    remove: remove.mutate,
  };
}
