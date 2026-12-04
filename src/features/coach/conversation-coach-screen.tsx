import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { conversationContext, type ConversationKind as Kind } from '@/api';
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

const KINDS: { value: Kind; label: string }[] = [
  { value: 'opener', label: 'An opener' },
  { value: 'reply', label: 'A reply' },
];

export function ConversationCoachScreen() {
  const clearance = useTabBarClearance();
  const { api } = useSession();
  const me = useQuery({ queryKey: ['me'], queryFn: () => api.me.getProfile() });
  const [kind, setKind] = useState<Kind>('opener');
  const [context, setContext] = useState('');
  const coach = useCoachRequest((a, input: { kind: Kind; context: string }) =>
    a.ai.conversationCoach({ context: conversationContext(input.kind, input.context), sharedInterests: (me.data ? allInterests(me.data) : []) }),
  );

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: clearance }]}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
      >
        <AppText variant="body" color="textMuted">
          Describe the moment in your own words. Don’t paste anyone’s private details. Suggestions are for you to edit and
          send yourself; Spark Coach never sends messages.
        </AppText>
        <AllowanceCard compact />
        <OptionChips label="I’d like" options={KINDS} value={kind} onChange={setKind} />
        <TextField
          label={kind === 'opener' ? 'What caught your eye?' : 'What did they say?'}
          hint={kind === 'opener' ? 'For example: their prompt about Sunday markets.' : 'Summarise it rather than pasting the whole chat.'}
          value={context}
          onChangeText={setContext}
          multiline
          maxLength={1000}
        />
        <Button
          label="Suggest"
          icon={Sparkles}
          loading={coach.isPending}
          disabled={context.trim().length < 3}
          accessibilityHint="Uses one Spark Coach request"
          onPress={() => coach.request({ kind, context: context.trim() })}
        />
        <SuggestionList
          suggestions={coach.suggestions}
          demo={coach.demo}
          error={coach.error}
          onEdit={coach.edit}
          onDiscard={coach.discard}
          copyTarget="your conversation"
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { gap: spacing.lg, paddingTop: spacing.md } });
