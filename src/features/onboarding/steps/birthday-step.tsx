import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ApiError } from '@/api';
import { AppText } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useSession } from '@/features/auth/session-provider';
import { spacing } from '@/theme';

import { OnboardingStep } from '../components/onboarding-step';
import { useOnboardingDraft } from '../onboarding-draft';
import { parseDob } from '../rules/age';
import { myProfileKey } from '../use-onboarding-status';

export function BirthdayStep() {
  const { api } = useSession();
  const queryClient = useQueryClient();
  const { draft, update } = useOnboardingDraft();
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const { day, month, year } = draft.dob;
  const filled = day.trim() && month.trim() && year.trim().length === 4;

  async function next() {
    // Age 0 here: the server decides about 18+ (and records an under-18 date), so a typed-in
    // under-18 date can't simply be changed and tried again.
    const parsed = parseDob(day, month, year, new Date(), 0);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setChecking(true);
    setError(null);
    try {
      await api.me.ageCheck(parsed.iso);
      update({ birthDate: parsed.iso });
      router.push('/onboarding/basics');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'UNDERAGE') {
        // The profile query now answers UNDERAGE, which moves the app to the adults-only screen.
        await queryClient.invalidateQueries({ queryKey: myProfileKey });
        return;
      }
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setChecking(false);
    }
  }

  const setPart = (part: 'day' | 'month' | 'year') => (value: string) => {
    setError(null);
    update({
      dob: { ...draft.dob, [part]: value.replace(/\D/g, '') },
      birthDate: null,
    });
  };

  return (
    <OnboardingStep
      step={2}
      title="When’s your birthday?"
      intro="Blinger is for adults aged 18 and over. Others only ever see your age, never your date of birth, and you can’t change it later."
      onContinue={next}
      loading={checking}
      blockedReason={filled ? null : 'Enter your day, month and year of birth.'}
      error={error}
    >
      <View style={styles.row} accessibilityLabel="Date of birth">
        <View style={styles.small}>
          <TextField
            label="Day"
            value={day}
            onChangeText={setPart('day')}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="DD"
            autoComplete="birthdate-day"
          />
        </View>
        <View style={styles.small}>
          <TextField
            label="Month"
            value={month}
            onChangeText={setPart('month')}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="MM"
            autoComplete="birthdate-month"
          />
        </View>
        <View style={styles.year}>
          <TextField
            label="Year"
            value={year}
            onChangeText={setPart('year')}
            keyboardType="number-pad"
            maxLength={4}
            placeholder="YYYY"
            autoComplete="birthdate-year"
          />
        </View>
      </View>
      <AppText variant="caption" color="textMuted">
        Your date of birth is kept private. Contact support if you ever need to correct it.
      </AppText>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  small: { flexGrow: 1, flexBasis: 72 },
  year: { flexGrow: 2, flexBasis: 110 },
});
