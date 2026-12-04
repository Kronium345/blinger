import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import type { CoachTone } from '@/api';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { AppText } from '@/components/ui/text';
import { useSession } from '@/features/auth/session-provider';
import { spacing } from '@/theme';

import { AllowanceCard } from './allowance-card';
import { OptionChips } from './option-chips';
import { SuggestionList } from './suggestion-list';
import { useCoachRequest } from './use-coach';
import { allInterests } from '@/features/onboarding/rules/interests';
import { useTabBarClearance } from '@/components/ui/tab-bar-clearance';

const TONES: { value: CoachTone; label: string }[] = [
  { value: 'warm', label: 'Warm' },
  { value: 'playful', label: 'Playful' },
  { value: 'thoughtful', label: 'Thoughtful' },
  { value: 'direct', label: 'Direct' },
];

export function ProfileStudioScreen() {
  const clearance = useTabBarClearance();
  const { api } = useSession();
  const me = useQuery({ queryKey: ['me'], queryFn: () => api.me.getProfile() });
  // Starts from the saved profile bio until the member types; never saved back automatically.
  const [typed, setBio] = useState<string | null>(null);
  const bio = typed ?? me.data?.bio ?? '';
  const [tone, setTone] = useState<CoachTone>('warm');
  const coach = useCoachRequest((a, input: { bio: string; tone: CoachTone }) =>
    a.ai.profileCoach({ ...input, interests: (me.data ? allInterests(me.data) : []) }),
  );
  const tooShort = bio.trim().length < 10;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: clearance }]}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
      >
        <AppText variant="body" color="textMuted">
          Write a rough bio and pick a tone. You’ll get a few versions to edit. Nothing changes on your profile unless you
          paste it there yourself.
        </AppText>
        <AllowanceCard compact />
        <TextField
          label="Your bio, in your words"
          hint="Only what you write here and your listed interests are used."
          value={bio}
          onChangeText={setBio}
          multiline
          maxLength={1000}
        />
        <OptionChips label="Tone" options={TONES} value={tone} onChange={setTone} />
        <Button
          label="Suggest versions"
          icon={Sparkles}
          loading={coach.isPending}
          disabled={tooShort}
          accessibilityHint={tooShort ? 'Write at least a sentence first' : 'Uses one Spark Coach request'}
          onPress={() => coach.request({ bio: bio.trim(), tone })}
        />
        <SuggestionList
          suggestions={coach.suggestions}
          demo={coach.demo}
          error={coach.error}
          onEdit={coach.edit}
          onDiscard={coach.discard}
          copyTarget="your profile bio"
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { gap: spacing.lg, paddingTop: spacing.md } });
