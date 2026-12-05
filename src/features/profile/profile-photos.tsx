import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Camera, EyeOff } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { PHOTO_LIMIT, type MyPhoto } from '@/api';
import { AppText } from '@/components/ui/text';
import { useSession } from '@/features/auth/session-provider';
import { myPhotosKey } from '@/features/photos/photo-keys';
import { photosHiddenFromOthers } from '@/features/photos/photo-order';
import { colors, iconSize, radius, spacing } from '@/theme';

/**
 * Your photos at the top of the Profile tab: the main photo large, the rest as small squares, or an
 * "Add photos" tile when there are none. Tapping opens Edit profile, where photos are managed.
 */
export function ProfilePhotos() {
  const { api } = useSession();
  const photos = useQuery({ queryKey: myPhotosKey, queryFn: () => api.me.photos.list() });
  const list = photos.data ?? [];
  const openEditor = () => router.push('/profile/edit');

  if (photos.isPending) return <View style={[styles.main, styles.placeholder]} />;

  if (list.length === 0) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add photos"
        accessibilityHint="Opens Edit profile, where you can take or choose up to 6 photos"
        onPress={openEditor}
        style={({ pressed }) => [styles.empty, pressed && styles.pressed]}
      >
        <View style={styles.emptyIcon}>
          <Camera size={iconSize.lg} color={colors.primary} />
        </View>
        <AppText variant="bodyStrong">Add photos</AppText>
        <AppText variant="caption" color="textMuted" style={styles.center}>
          Up to {PHOTO_LIMIT}. Until then, people see your abstract art.
        </AppText>
      </Pressable>
    );
  }

  const [main, ...rest] = list;
  return (
    <View style={styles.root}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Your main photo: ${main.alt}`}
        accessibilityHint="Opens Edit profile to change your photos"
        onPress={openEditor}
        style={styles.main}
      >
        <OwnPhoto photo={main} size="full" />
        <View style={styles.badge}>
          <AppText variant="caption" color="textInverse">
            Main photo
          </AppText>
        </View>
      </Pressable>
      {rest.length > 0 ? (
        <View style={styles.row}>
          {rest.map((photo, i) => (
            <Pressable
              key={photo.id}
              accessibilityRole="button"
              accessibilityLabel={`Photo ${i + 2} of ${list.length}: ${photo.alt}`}
              onPress={openEditor}
              style={styles.thumb}
            >
              <OwnPhoto photo={photo} size="thumb" />
            </Pressable>
          ))}
        </View>
      ) : null}
      {photosHiddenFromOthers(list) ? (
        <AppText variant="caption" color="textMuted" accessibilityRole="text">
          Add a main photo of just you so others can see your photos. Until then, they see your abstract art.
        </AppText>
      ) : null}
    </View>
  );
}

/** One of your photos. Signed URLs expire after about an hour: on a failure, refetch the list once. */
function OwnPhoto({ photo, size }: { photo: MyPhoto; size: 'full' | 'thumb' }) {
  const queryClient = useQueryClient();
  const reducedMotion = useReducedMotion();
  const uri = size === 'full' ? photo.url : photo.thumbUrl;
  const [failed, setFailed] = useState(false);
  const refreshed = useRef(false);
  return (
    <View style={[StyleSheet.absoluteFill, styles.placeholder]}>
      {!failed ? (
        <Image
          source={{ uri, cacheKey: `${photo.id}-${size}` }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={reducedMotion ? 0 : 150}
          onError={() => {
            setFailed(true);
            if (!refreshed.current) {
              refreshed.current = true;
              void queryClient.invalidateQueries({ queryKey: myPhotosKey });
            }
          }}
        />
      ) : null}
      {photo.status === 'pending' ? (
        <View style={styles.pending}>
          <EyeOff size={iconSize.sm} color={colors.textInverse} />
          <AppText variant="caption" color="textInverse">
            Only you can see this for now
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  main: { width: '100%', aspectRatio: 4 / 5, borderRadius: radius.lg, overflow: 'hidden' },
  placeholder: { backgroundColor: colors.surfaceMuted },
  badge: {
    position: 'absolute',
    left: spacing.sm,
    top: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceInverse,
  },
  pending: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.xs,
    backgroundColor: colors.surfaceInverse,
  },
  row: { flexDirection: 'row', gap: spacing.sm },
  thumb: { flex: 1, maxWidth: '18.4%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden' },
  empty: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.background,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
});
