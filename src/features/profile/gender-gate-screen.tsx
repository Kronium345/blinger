import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { type Gender, type ShowMe } from '@/api';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { useSession } from '@/features/auth/session-provider';
import { GenderPicker } from '@/features/onboarding/components/gender-picker';
import { myProfileKey } from '@/features/onboarding/use-onboarding-status';
import { useProfileOptions } from '@/features/onboarding/use-profile-options';
import { spacing } from '@/theme';

import { profileToInput } from './profile-input';

/**
 * Required once for profiles created before gender was asked. Saving updates the shared ['me']
 * query, and the root layout's guards then open the tabs.
 */
export function GenderGateScreen() {
  const { api, signOut } = useSession();
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: myProfileKey, queryFn: () => api.me.getProfile() });
  const options = useProfileOptions();
  const [gender, setGender] = useState<Gender | null>(null);
  const [showMe, setShowMe] = useState<ShowMe | null>(null);

  const save = useMutation({
    mutationFn: () => {
      if (!me.data || !gender || !showMe) throw new Error('Choose both first.');
      return api.me.saveProfile(profileToInput(me.data, { gender, showMe }));
    },
    onSuccess: async (saved) => {
      queryClient.setQueryData(myProfileKey, saved);
      await queryClient.invalidateQueries({ queryKey: ['discovery'] });
    },
  });

  const blocked = !gender ? 'Choose how you identify.' : !showMe ? 'Choose who you’d like to see.' : null;

  return (
    <Screen edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="title">One new question</AppText>
        <AppText>Blinger now shows you to people who want to meet you, and them to you. Tell us two things to carry on.</AppText>
        {options.data ? (
          <GenderPicker
            options={options.data}
            gender={gender}
            showMe={showMe}
            onChange={(patch) => {
              if (patch.gender) setGender(patch.gender);
              if (patch.showMe) setShowMe(patch.showMe);
            }}
          />
        ) : (
          <AppText color="textMuted">{options.isError ? 'Couldn’t load the choices. Check your connection.' : 'Loading…'}</AppText>
        )}
      </ScrollView>
      <View style={styles.footer}>
        {save.isError ? (
          <AppText variant="caption" color="danger" accessibilityRole="alert">
            Couldn’t save. Check your connection and try again.
          </AppText>
        ) : blocked ? (
          <AppText variant="caption" color="textMuted" accessibilityLiveRegion="polite">
            {blocked}
          </AppText>
        ) : null}
        <Button label="Save and continue" disabled={!!blocked || !me.data} loading={save.isPending} onPress={() => save.mutate()} />
        <Button label="Sign out" variant="ghost" disabled={save.isPending} onPress={signOut} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingVertical: spacing.lg },
  footer: { gap: spacing.sm, paddingVertical: spacing.md },
});
