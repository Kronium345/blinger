import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Heart, HeartHandshake, Lock } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { quotaDetails, type DiscoveryProfile } from '@/api';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { useSession } from '@/features/auth/session-provider';
import { membershipKeys } from '@/features/membership/membership-provider';
import { showBanner } from '@/lib/notifications/banner';
import { colors, iconSize, radius, spacing } from '@/theme';

import { matchKeys } from './match-keys';

/**
 * "Likes you". Plus members see who liked them and can like back; Free members see an honest
 * count only (no blurred cards, no teasers) and a plain link to Plus.
 */
export function LikesYou() {
  const { api, session } = useSession();
  const userId = session?.userId ?? 'signed-out';
  const queryClient = useQueryClient();
  const received = useQuery({ queryKey: membershipKeys.received(userId), queryFn: () => api.likes.received() });

  const likeBack = useMutation({
    mutationFn: (profile: DiscoveryProfile) => api.likes.decide(profile.id, 'like'),
    onSuccess: (result, profile) => {
      if (result.matched) {
        showBanner({ title: 'It’s mutual!', message: `You and ${profile.displayName} liked each other.`, icon: HeartHandshake });
        queryClient.invalidateQueries({ queryKey: matchKeys.list(userId) });
      }
    },
    onError: (error) =>
      showBanner({
        title: 'That didn’t save',
        message: quotaDetails(error)?.feature === 'likes' ? 'You’ve used today’s likes. Passing is unlimited.' : 'Please try again.',
      }),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: membershipKeys.received(userId) });
      queryClient.invalidateQueries({ queryKey: membershipKeys.usage(userId) });
    },
  });

  if (received.isPending) return <ActivityIndicator color={colors.primary} accessibilityLabel="Loading likes" />;
  if (received.isError || !received.data) return null;
  const { count, profiles } = received.data;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Heart size={iconSize.md} color={colors.primary} />
        <AppText variant="heading" style={styles.flex}>
          Likes you
        </AppText>
        <AppText variant="label" color="textMuted">
          {count}
        </AppText>
      </View>

      {profiles === null ? (
        <>
          <AppText variant="body">
            {count === 0
              ? 'No new likes yet.'
              : `${count} ${count === 1 ? 'person has' : 'people have'} liked you. Keep discovering: if you like them too, it’s a match.`}
          </AppText>
          {count > 0 ? (
            <Button
              label="See who with Blinger Plus"
              variant="outline"
              size="md"
              icon={Lock}
              onPress={() => router.push({ pathname: '/paywall', params: { reason: 'likes-you' } })}
            />
          ) : null}
        </>
      ) : profiles.length === 0 ? (
        <AppText variant="body" color="textMuted">
          No new likes yet.
        </AppText>
      ) : (
        profiles.map((p) => (
          <View key={p.id} style={styles.row}>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">
                {p.displayName}, {p.age}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {p.areaLabel}
                {p.isFixture ? ' · fictional demo profile' : ''}
              </AppText>
            </View>
            <Button
              label="Like back"
              size="md"
              icon={Heart}
              loading={likeBack.isPending && likeBack.variables?.id === p.id}
              onPress={() => likeBack.mutate(p)}
              accessibilityLabel={`Like ${p.displayName} back`}
            />
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
});
