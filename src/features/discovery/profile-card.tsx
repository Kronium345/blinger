import { Image } from 'expo-image';
import { Ellipsis, MapPin, Sparkles, Target } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { GOAL_LABELS, type DiscoveryProfile } from '@/api';
import { Chip } from '@/components/ui/chip';
import { AppText } from '@/components/ui/text';
import { colors, elevation, iconSize, radius, spacing, touchTarget } from '@/theme';

import type { CommonGround } from './common-ground';
import { ProfileArt } from './profile-art';

type ProfileCardProps = {
  profile: DiscoveryProfile;
  commonGround: CommonGround;
  /** Opens report / block. Present on every card (AGENTS.md › Safety). */
  onSafety?: () => void;
};

/**
 * Discovery card. Leads with goals and what you share, not just a picture:
 * the art panel is under half the card and the text carries the profile.
 */
export const ProfileCard = memo(function ProfileCard({ profile, commonGround, onSafety }: ProfileCardProps) {
  const photo = profile.photos[0];
  const shared = new Set(commonGround.sharedInterests);

  return (
    <View style={styles.card}>
      <View style={styles.media}>
        {photo ? (
          <Image source={{ uri: photo.url }} alt={photo.alt} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        ) : (
          <ProfileArt seed={profile.illustration?.seed ?? 1} initial={profile.displayName.charAt(0)} />
        )}

        {profile.isFixture ? (
          <View style={styles.fixtureBadge}>
            <AppText variant="overline" color="textInverse">
              FICTIONAL DEMO PROFILE
            </AppText>
          </View>
        ) : null}

        {onSafety ? (
          <Pressable
            onPress={onSafety}
            accessibilityRole="button"
            accessibilityLabel={`Report or block ${profile.displayName}`}
            hitSlop={8}
            style={({ pressed }) => [styles.safetyButton, pressed && styles.pressed]}
          >
            <Ellipsis size={iconSize.lg} color={colors.text} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.nameRow}>
          <AppText variant="title" numberOfLines={1} style={styles.name}>
            {profile.displayName}
          </AppText>
          <AppText variant="heading" color="textMuted">
            {profile.age}
          </AppText>
        </View>

        <View style={styles.metaRow}>
          <MapPin size={iconSize.sm} color={colors.textMuted} />
          <AppText variant="caption" color="textMuted">
            {profile.areaLabel}
          </AppText>
          <Target size={iconSize.sm} color={colors.textMuted} style={styles.metaGap} />
          <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.flex}>
            {profile.goals.map((g) => GOAL_LABELS[g]).join(' · ')}
          </AppText>
        </View>

        {commonGround.summary ? (
          <View style={styles.commonGround} accessibilityLabel={`Common ground: ${commonGround.summary}`} accessible>
            <Sparkles size={iconSize.md} color={colors.like} />
            <View style={styles.flex}>
              <AppText variant="overline" color="like">
                COMMON GROUND
              </AppText>
              <AppText variant="caption" color="text" numberOfLines={2}>
                {commonGround.summary}
              </AppText>
            </View>
          </View>
        ) : null}

        <View style={styles.chips}>
          {profile.interests.slice(0, 4).map((interest) => (
            <Chip key={interest} label={interest} tone={shared.has(interest) ? 'shared' : 'default'} icon={shared.has(interest) ? Sparkles : undefined} />
          ))}
        </View>

        {profile.prompt ? (
          <View style={styles.prompt}>
            <AppText variant="caption" color="textMuted" numberOfLines={1}>
              {profile.prompt.question}
            </AppText>
            <AppText variant="bodyStrong" numberOfLines={2}>
              {profile.prompt.answer}
            </AppText>
          </View>
        ) : (
          <AppText variant="body" numberOfLines={3}>
            {profile.bio}
          </AppText>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    ...elevation.card,
  },
  media: { flex: 0.42, minHeight: 140, backgroundColor: colors.surfaceMuted },
  fixtureBadge: {
    position: 'absolute',
    left: spacing.md,
    top: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceInverse,
  },
  safetyButton: {
    position: 'absolute',
    right: spacing.sm,
    top: spacing.sm,
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  pressed: { opacity: 0.7 },
  body: { flex: 0.58, padding: spacing.lg, gap: spacing.sm },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  name: { flexShrink: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  metaGap: { marginLeft: spacing.sm },
  flex: { flex: 1 },
  commonGround: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  prompt: { gap: spacing.xxs, paddingTop: spacing.xs },
});
