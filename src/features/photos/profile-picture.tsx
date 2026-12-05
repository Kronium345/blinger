import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { memo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { DiscoveryProfile } from '@/api';
import { ProfileArt } from '@/features/discovery/profile-art';

type ProfilePictureProps = {
  profile: Pick<DiscoveryProfile, 'displayName' | 'photos' | 'illustration'>;
  /** `thumb` (400 px) for rows and avatars, `full` for cards and the match profile. */
  size: 'thumb' | 'full';
  /**
   * The query that delivered this profile. Signed photo URLs expire after about an hour: when the
   * image fails, this query is refetched once to get fresh URLs.
   */
  refreshKey?: QueryKey;
  /** Decorative where the name is already announced nearby (rows, headers). */
  decorative?: boolean;
};

/**
 * The member's first photo, filling its parent. The abstract art sits underneath, so it shows while
 * the photo loads, for members without photos and when a photo can't be loaded.
 */
export const ProfilePicture = memo(function ProfilePicture({ profile, size, refreshKey, decorative }: ProfilePictureProps) {
  const queryClient = useQueryClient();
  const reducedMotion = useReducedMotion();
  const photo = profile.photos[0];
  const uri = photo ? (size === 'thumb' ? photo.thumbUrl : photo.url) : null;
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const refreshed = useRef<string | null>(null);

  function onError() {
    if (!uri) return;
    setFailedUri(uri);
    if (refreshKey && refreshed.current !== uri) {
      refreshed.current = uri;
      void queryClient.invalidateQueries({ queryKey: refreshKey });
    }
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      <ProfileArt seed={profile.illustration?.seed ?? 1} initial={profile.displayName.charAt(0)} />
      {uri && failedUri !== uri ? (
        <Image
          source={{ uri, cacheKey: photo ? `${photo.id}-${size}` : undefined }}
          alt={decorative ? undefined : photo?.alt}
          accessible={!decorative}
          accessibilityLabel={decorative ? undefined : photo?.alt}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={reducedMotion ? 0 : 150}
          onError={onError}
        />
      ) : null}
    </View>
  );
});
