import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { HeartCrack, MapPin, MessageCircle, MessageCircleQuestion, ShieldAlert, Sparkles, Target } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { ApiError, GENDER_LABELS, GOAL_LABELS, ICEBREAKER_ANSWER_MAX, type Icebreaker, type MatchDetail } from '@/api';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { useTabBarClearance } from '@/components/ui/tab-bar-clearance';
import { AppText } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useSession } from '@/features/auth/session-provider';
import { findCommonGround } from '@/features/discovery/common-ground';
import { membershipKeys } from '@/features/membership/membership-provider';
import { allInterests } from '@/features/onboarding/rules/interests';
import { myProfileKey } from '@/features/onboarding/use-onboarding-status';
import { ProfilePicture } from '@/features/photos/profile-picture';
import { showBanner } from '@/lib/notifications/banner';
import { colors, iconSize, radius, spacing } from '@/theme';

import { icebreakerLater, matchKeys } from './match-keys';

/** One match: their profile, Common Ground, Break the Ice, a way into the chat, and report/block/unmatch. */
export function MatchScreen() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const { api, session } = useSession();
  const userId = session?.userId ?? 'signed-out';
  const clearance = useTabBarClearance();
  const queryClient = useQueryClient();
  const match = useQuery({
    queryKey: matchKeys.detail(userId, matchId),
    queryFn: () => api.matches.get(matchId),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  });
  const me = useQuery({ queryKey: myProfileKey, queryFn: () => api.me.getProfile(), staleTime: 5 * 60_000 });
  const [confirming, setConfirming] = useState(false);

  const unmatch = useMutation({
    mutationFn: () => api.matches.unmatch(matchId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: matchKeys.detail(userId, matchId) });
      queryClient.removeQueries({ queryKey: matchKeys.messages(userId, matchId) });
      queryClient.invalidateQueries({ queryKey: matchKeys.unread(userId) });
      queryClient.invalidateQueries({ queryKey: matchKeys.list(userId) });
      queryClient.invalidateQueries({ queryKey: membershipKeys.received(userId) });
      showBanner({ title: 'Unmatched', message: 'You won’t see each other again.', icon: HeartCrack });
      router.back();
    },
    onError: () => showBanner({ title: 'That didn’t go through', message: 'Check your connection and try again.' }),
  });

  if (match.isPending) {
    return (
      <Screen edges={[]}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading match" />
        </View>
      </Screen>
    );
  }
  if (match.isError || !match.data) {
    const gone = match.error instanceof ApiError && match.error.status === 404;
    return (
      <Screen edges={[]}>
        <EmptyState
          icon={gone ? HeartCrack : MessageCircle}
          title={gone ? 'This match is no longer available' : 'Can’t load this match'}
          message={gone ? 'They may have unmatched, or one of you blocked the other.' : 'Check your connection and try again.'}
          action={
            gone ? (
              <Button label="Back to matches" variant="outline" onPress={() => router.back()} />
            ) : (
              <Button label="Try again" variant="outline" onPress={() => match.refetch()} />
            )
          }
        />
      </Screen>
    );
  }

  const { profile } = match.data;
  const commonGround = me.data
    ? findCommonGround({ goals: me.data.goals, interests: allInterests(me.data) }, profile)
    : { sharedInterests: [], sharedGoals: [], summary: null };
  const shared = new Set(commonGround.sharedInterests);

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: profile.displayName }} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: clearance }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.art}>
            <ProfilePicture profile={profile} size="full" refreshKey={matchKeys.detail(userId, matchId)} />
          </View>
          <View style={styles.flex}>
            <AppText variant="title">
              {profile.displayName}, {profile.age}
            </AppText>
            <View style={styles.meta}>
              <MapPin size={iconSize.sm} color={colors.textMuted} />
              <AppText variant="caption" color="textMuted">
                {profile.gender ? `${GENDER_LABELS[profile.gender]} · ` : ''}
                {profile.areaLabel}
              </AppText>
            </View>
            <View style={styles.meta}>
              <Target size={iconSize.sm} color={colors.textMuted} />
              <AppText variant="caption" color="textMuted" style={styles.flex}>
                {profile.goals.map((g) => GOAL_LABELS[g]).join(' · ')}
              </AppText>
            </View>
          </View>
        </View>
        {profile.isFixture ? (
          <AppText variant="overline" color="textMuted">
            FICTIONAL DEMO PROFILE
          </AppText>
        ) : null}

        <IcebreakerCard matchId={matchId} name={profile.displayName} icebreaker={match.data.icebreaker} />

        {commonGround.summary ? (
          <View style={styles.card} accessible accessibilityLabel={`Common ground: ${commonGround.summary}`}>
            <View style={styles.meta}>
              <Sparkles size={iconSize.md} color={colors.like} />
              <AppText variant="overline" color="like">
                COMMON GROUND
              </AppText>
            </View>
            <AppText variant="body">{commonGround.summary}</AppText>
          </View>
        ) : null}

        <View style={styles.card}>
          <AppText variant="heading">About {profile.displayName}</AppText>
          {profile.bio ? <AppText variant="body">{profile.bio}</AppText> : null}
          {profile.prompt ? (
            <View style={styles.prompt}>
              <AppText variant="caption" color="textMuted">
                {profile.prompt.question}
              </AppText>
              <AppText variant="bodyStrong">{profile.prompt.answer}</AppText>
            </View>
          ) : null}
          <View style={styles.chips}>
            {profile.interests.map((interest) => (
              <Chip
                key={interest}
                label={interest}
                tone={shared.has(interest) ? 'shared' : 'default'}
                icon={shared.has(interest) ? Sparkles : undefined}
              />
            ))}
          </View>
        </View>

        <Button
          label={`Message ${profile.displayName}`}
          icon={MessageCircle}
          onPress={() => router.push({ pathname: '/matches/chat/[matchId]', params: { matchId, name: profile.displayName } })}
        />

        <View style={styles.actions}>
          <Button
            label={`Report or block ${profile.displayName}`}
            variant="outline"
            size="md"
            icon={ShieldAlert}
            onPress={() => router.push({ pathname: '/safety/[profileId]', params: { profileId: profile.id, name: profile.displayName } })}
          />
          {confirming ? (
            <View style={styles.confirm} accessibilityRole="alert">
              <AppText variant="bodyStrong">Unmatch with {profile.displayName}?</AppText>
              <AppText variant="body">
                You won’t see each other again, and your messages and Break the Ice answers are deleted. This can’t be undone.
              </AppText>
              <Button label="Unmatch" variant="danger" size="md" loading={unmatch.isPending} onPress={() => unmatch.mutate()} />
              <Button label="Keep the match" variant="ghost" size="md" disabled={unmatch.isPending} onPress={() => setConfirming(false)} />
            </View>
          ) : (
            <Button label="Unmatch" variant="ghost" size="md" icon={HeartCrack} onPress={() => setConfirming(true)} />
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

/** Break the Ice: answer privately; both answers show only once both have answered. Skipping stores nothing. */
function IcebreakerCard({ matchId, name, icebreaker }: { matchId: string; name: string; icebreaker: Icebreaker }) {
  const { api, session } = useSession();
  const userId = session?.userId ?? 'signed-out';
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [later, setLater] = useState(() => icebreakerLater.has(userId, matchId));

  const send = useMutation({
    mutationFn: (answer: string) => api.matches.answer(matchId, answer),
    onSuccess: (next) => {
      setFieldError(null);
      queryClient.setQueryData<MatchDetail>(matchKeys.detail(userId, matchId), (old) => (old ? { ...old, icebreaker: next } : old));
      queryClient.invalidateQueries({ queryKey: matchKeys.list(userId) });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'INVALID_TEXT') {
        setFieldError('Please remove links, contact details or words that aren’t allowed on Blinger.');
      } else if (error instanceof ApiError && error.code === 'ALREADY_ANSWERED') {
        queryClient.invalidateQueries({ queryKey: matchKeys.detail(userId, matchId) });
      } else if (error instanceof ApiError && error.status === 404) {
        queryClient.invalidateQueries({ queryKey: matchKeys.all(userId) });
      } else {
        // The draft stays in the field, so nothing typed is lost.
        showBanner({ title: 'That didn’t send', message: 'Check your connection and try again.' });
      }
    },
  });

  const setLaterFlag = (value: boolean) => {
    icebreakerLater.set(userId, matchId, value);
    setLater(value);
  };

  const header = (
    <View style={styles.meta}>
      <MessageCircleQuestion size={iconSize.md} color={colors.primary} />
      <AppText variant="overline" color="primary">
        BREAK THE ICE
      </AppText>
    </View>
  );

  if (icebreaker.myAnswer !== null) {
    return (
      <View style={styles.card}>
        {header}
        <AppText variant="heading">{icebreaker.question}</AppText>
        <View style={styles.answer}>
          <AppText variant="label" color="textMuted">
            You
          </AppText>
          <AppText variant="body">{icebreaker.myAnswer}</AppText>
        </View>
        {icebreaker.theirAnswer !== null ? (
          <View style={styles.answer}>
            <AppText variant="label" color="textMuted">
              {name}
            </AppText>
            <AppText variant="body">{icebreaker.theirAnswer}</AppText>
          </View>
        ) : (
          <AppText variant="body" color="textMuted" accessibilityLiveRegion="polite">
            Waiting for {name}. Their answer appears here once they’ve answered too.
          </AppText>
        )}
      </View>
    );
  }

  if (later) {
    return (
      <View style={styles.card}>
        {header}
        <AppText variant="body" color="textMuted">
          You skipped this for now. {name} won’t be told.
        </AppText>
        <Button label="Answer Break the Ice" variant="outline" size="md" onPress={() => setLaterFlag(false)} />
      </View>
    );
  }

  const trimmed = draft.trim();
  return (
    <View style={styles.card}>
      {header}
      <AppText variant="heading">{icebreaker.question}</AppText>
      <AppText variant="caption" color="textMuted">
        {icebreaker.theyAnswered
          ? `${name} has answered. Answer to see theirs.`
          : 'Answer privately. You’ll both see each other’s answers once you’ve both answered.'}
      </AppText>
      <TextField
        label="Your answer"
        value={draft}
        onChangeText={(text) => {
          setDraft(text);
          if (fieldError) setFieldError(null);
        }}
        multiline
        maxLength={ICEBREAKER_ANSWER_MAX}
        error={fieldError}
        hint="You can’t edit it after sending."
      />
      <Button label="Send answer" size="md" loading={send.isPending} disabled={trimmed.length === 0} onPress={() => send.mutate(trimmed)} />
      <Button label="Maybe later" variant="ghost" size="md" disabled={send.isPending} onPress={() => setLaterFlag(true)} />
    </View>
  );
}

const ART = 88;

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { gap: spacing.lg, paddingTop: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  art: { width: ART, height: ART, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.surfaceMuted },
  flex: { flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  prompt: { gap: spacing.xxs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  answer: { gap: spacing.xxs, paddingTop: spacing.xs },
  actions: { gap: spacing.sm },
  confirm: { gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg },
});
