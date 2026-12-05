import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { ApiError, type MyProfile, type ProfileOptions } from '@/api';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useSession } from '@/features/auth/session-provider';
import { AreaPicker } from '@/features/onboarding/components/area-picker';
import { GenderPicker } from '@/features/onboarding/components/gender-picker';
import { GoalPicker } from '@/features/onboarding/components/goal-picker';
import { InterestPicker } from '@/features/onboarding/components/interest-picker';
import { PromptPicker } from '@/features/onboarding/components/prompt-picker';
import { formatDob } from '@/features/onboarding/rules/age';
import { interestCountError } from '@/features/onboarding/rules/interests';
import { displayNameError, freeTextError } from '@/features/onboarding/rules/profile-text';
import { myProfileKey } from '@/features/onboarding/use-onboarding-status';
import { useProfileOptions } from '@/features/onboarding/use-profile-options';
import { PhotoManager } from '@/features/photos/photo-manager';
import { colors, radius, spacing } from '@/theme';

export function EditProfileScreen() {
  const { api } = useSession();
  const me = useQuery({
    queryKey: myProfileKey,
    queryFn: () => api.me.getProfile(),
  });
  const options = useProfileOptions();

  return (
    <Screen edges={['top', 'bottom']}>
      {me.data && options.data ? (
        <EditForm profile={me.data} options={options.data} />
      ) : (
        <View style={styles.center}>
          <AppText color="textMuted">
            {me.isError || options.isError ? 'Couldn’t load your profile. Check your connection.' : 'Loading…'}
          </AppText>
          <Button label="Close" variant="ghost" onPress={() => router.back()} />
        </View>
      )}
    </Screen>
  );
}

function EditForm({ profile, options }: { profile: MyProfile; options: ProfileOptions }) {
  const { api } = useSession();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    displayName: profile.displayName,
    areaId: profile.areaId,
    gender: profile.gender,
    showMe: profile.showMe,
    goals: profile.goals,
    interests: profile.interests,
    customInterests: profile.customInterests,
    bio: profile.bio,
    prompt: profile.prompt?.questionId ? { questionId: profile.prompt.questionId, answer: profile.prompt.answer } : null,
  });
  const update = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const { limits } = options;

  const nameError = displayNameError(form.displayName, limits.displayName);
  const bioError = freeTextError(form.bio, limits.bio.max);
  const promptError = form.prompt ? freeTextError(form.prompt.answer, limits.promptAnswer.max) : null;
  const countError = interestCountError(form.interests.length + form.customInterests.length, limits.interests);
  const blocked = nameError
    ? 'Check your name.'
    : !form.areaId
      ? 'Choose your area.'
      : !form.gender || !form.showMe
        ? 'Choose your gender and who you’d like to see.'
        : form.goals.length === 0
        ? 'Pick at least one thing you’re looking for.'
        : (countError ?? (bioError || promptError ? 'Check the highlighted text.' : null));

  const save = useMutation({
    mutationFn: () =>
      api.me.saveProfile({
        displayName: form.displayName,
        areaId: form.areaId ?? '',
        gender: form.gender ?? 'woman',
        showMe: form.showMe ?? 'everyone',
        goals: form.goals,
        interests: form.interests,
        customInterests: form.customInterests,
        bio: form.bio,
        prompt: form.prompt?.answer.trim() ? form.prompt : null,
      }),
    onSuccess: async (saved) => {
      queryClient.setQueryData(myProfileKey, saved);
      await queryClient.invalidateQueries({ queryKey: ['discovery'] });
      router.back();
    },
  });

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <AppText variant="title">Edit profile</AppText>
        {/* Photos save as soon as they change; the rest saves with the button below. */}
        <PhotoManager />
        <TextField
          label="Name to show"
          value={form.displayName}
          onChangeText={(displayName) => update({ displayName })}
          maxLength={limits.displayName.max}
          error={nameError}
          autoCapitalize="words"
        />
        {profile.birthDate ? (
          <View style={styles.note}>
            <AppText variant="label">Date of birth: {formatDob(profile.birthDate)}</AppText>
            <AppText variant="caption" color="textMuted">
              Others only see your age ({profile.age}). To correct your date of birth, contact support.
            </AppText>
          </View>
        ) : null}
        <AppText variant="heading" accessibilityRole="header">
          Your area
        </AppText>
        <AreaPicker areas={options.areas} value={form.areaId} onChange={(areaId) => update({ areaId })} />
        <GenderPicker options={options} gender={form.gender} showMe={form.showMe} onChange={(patch) => update(patch)} />
        <AppText variant="heading" accessibilityRole="header">
          Looking for
        </AppText>
        <GoalPicker goals={options.goals} value={form.goals} onChange={(goals) => update({ goals })} />
        <InterestPicker
          options={options}
          interests={form.interests}
          customInterests={form.customInterests}
          onChange={(next) => update(next)}
        />
        <TextField
          label="About you"
          value={form.bio}
          onChangeText={(bio) => update({ bio })}
          multiline
          maxLength={limits.bio.max}
          error={bioError}
        />
        <AppText variant="heading" accessibilityRole="header">
          A prompt
        </AppText>
        <PromptPicker options={options} value={form.prompt} onChange={(prompt) => update({ prompt })} />
      </ScrollView>
      <View style={styles.footer}>
        {save.error ? (
          <AppText variant="caption" color="danger" accessibilityRole="alert">
            {save.error instanceof ApiError ? save.error.message : 'Couldn’t save. Please try again.'}
          </AppText>
        ) : blocked ? (
          <AppText variant="caption" color="textMuted">
            {blocked}
          </AppText>
        ) : null}
        <Button label="Save" onPress={() => save.mutate()} loading={save.isPending} disabled={!!blocked} />
        <Button label="Cancel" variant="ghost" onPress={() => router.back()} disabled={save.isPending} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  content: {
    gap: spacing.lg,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xl,
  },
  note: {
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  footer: { gap: spacing.sm, paddingVertical: spacing.md },
});
