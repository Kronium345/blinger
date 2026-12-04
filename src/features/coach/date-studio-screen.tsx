import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { Check, Copy, Lock, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { DATE_BUDGET_GBP, type DateBudget } from '@/api';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { AppText } from '@/components/ui/text';
import { useSession } from '@/features/auth/session-provider';
import { useMembership } from '@/features/membership/use-membership';
import { showBanner } from '@/lib/notifications/banner';
import { colors, iconSize, radius, spacing, touchTarget } from '@/theme';

import { AllowanceCard } from './allowance-card';
import { OptionChips } from './option-chips';
import { SuggestionList } from './suggestion-list';
import { useCoachRequest } from './use-coach';
import { allInterests } from '@/features/onboarding/rules/interests';
import { useTabBarClearance } from '@/components/ui/tab-bar-clearance';

const BUDGETS: { value: DateBudget; label: string }[] = [
  { value: 'under-15', label: 'Under £15' },
  { value: '15-30', label: '£15–30' },
  { value: '30-60', label: '£30–60' },
  { value: '60-plus', label: '£60+' },
];

const SAFETY = [
  'Meet somewhere public for the first date',
  'Tell a friend where you’ll be and when',
  'Arrange your own way there and back',
  'Keep your drink with you',
];

export function DateStudioScreen() {
  const clearance = useTabBarClearance();
  const { subscription } = useMembership();
  const aiAllowed = subscription?.capabilities.aiDatePlanner ?? false;
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: clearance }]}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
      >
        <ManualPlanner />
        {aiAllowed ? <AiDateIdeas /> : <PlusDateIdeas />}
      </ScrollView>
    </Screen>
  );
}

/** Free for everyone: a simple plan you write yourself, kept only on this screen. */
function ManualPlanner() {
  const [where, setWhere] = useState('');
  const [when, setWhen] = useState('');
  const [plan, setPlan] = useState('');
  const [checked, setChecked] = useState<string[]>([]);
  const summary = [where && `Where: ${where}`, when && `When: ${when}`, plan && `Plan: ${plan}`].filter(Boolean).join('\n');

  return (
    <View style={styles.card}>
      <AppText variant="heading">Plan it yourself</AppText>
      <AppText variant="caption" color="textMuted">
        Free for everyone. This stays on your phone until you copy it.
      </AppText>
      <TextField label="Where" hint="A public place you both can reach" value={where} onChangeText={setWhere} maxLength={120} />
      <TextField label="When" value={when} onChangeText={setWhen} maxLength={80} />
      <TextField label="The plan" value={plan} onChangeText={setPlan} multiline maxLength={500} />
      <AppText variant="label">Before you go</AppText>
      {SAFETY.map((item) => {
        const on = checked.includes(item);
        return (
          <Pressable
            key={item}
            onPress={() => setChecked((c) => (on ? c.filter((x) => x !== item) : [...c, item]))}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={styles.check}
          >
            <View style={[styles.box, on && styles.boxOn]}>{on ? <Check size={iconSize.sm} color={colors.onPrimary} /> : null}</View>
            <AppText variant="body" style={styles.flex}>
              {item}
            </AppText>
          </Pressable>
        );
      })}
      <Button
        label="Copy plan"
        variant="outline"
        size="md"
        icon={Copy}
        disabled={!summary}
        onPress={async () => {
          await Clipboard.setStringAsync(summary);
          showBanner({ title: 'Plan copied', message: 'Share it with your match or a friend yourself.', icon: Copy });
        }}
      />
    </View>
  );
}

function PlusDateIdeas() {
  return (
    <View style={styles.card}>
      <AppText variant="heading">AI date ideas</AppText>
      <AppText variant="body">
        With Blinger Plus, Spark Coach suggests first-date ideas for your area and budget, with cost estimates and safety
        notes.
      </AppText>
      <Button
        label="See Blinger Plus"
        variant="outline"
        size="md"
        icon={Lock}
        onPress={() => router.push({ pathname: '/paywall', params: { reason: 'date-studio' } })}
      />
    </View>
  );
}

function AiDateIdeas() {
  const { api } = useSession();
  const me = useQuery({ queryKey: ['me'], queryFn: () => api.me.getProfile() });
  const [area, setArea] = useState('');
  const [budget, setBudget] = useState<DateBudget>('15-30');
  const [accessibility, setAccessibility] = useState('');
  const coach = useCoachRequest((a, input: { area: string; budget: DateBudget; accessibility?: string }) =>
    a.ai.datePlanner({
      area: input.area,
      budgetPerPerson: { amount: DATE_BUDGET_GBP[input.budget], currency: 'GBP' },
      interests: (me.data ? allInterests(me.data) : []),
      ...(input.accessibility ? { accessibilityNeeds: input.accessibility } : {}),
    }),
  );

  return (
    <View style={styles.card}>
      <AppText variant="heading">AI date ideas</AppText>
      <AllowanceCard compact />
      <TextField label="Area" hint="A town or neighbourhood, never an address" value={area} onChangeText={setArea} maxLength={80} />
      <OptionChips label="Budget each" options={BUDGETS} value={budget} onChange={setBudget} />
      <TextField
        label="Access needs (optional)"
        hint="For example: step-free, quiet, no alcohol"
        value={accessibility}
        onChangeText={setAccessibility}
        maxLength={200}
      />
      <Button
        label="Suggest ideas"
        icon={Sparkles}
        size="md"
        loading={coach.isPending}
        disabled={area.trim().length < 2}
        accessibilityHint="Uses one Spark Coach request"
        onPress={() => coach.request({ area: area.trim(), budget, accessibility: accessibility.trim() || undefined })}
      />
      <AppText variant="caption" color="textMuted">
        Prices are estimates. Check opening times and costs before you go; Spark Coach doesn’t book anything.
      </AppText>
      <SuggestionList
        suggestions={coach.suggestions}
        demo={coach.demo}
        error={coach.error}
        onEdit={coach.edit}
        onDiscard={coach.discard}
        copyTarget="your plan or chat"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.md },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  flex: { flex: 1 },
  check: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: touchTarget },
  box: {
    width: 24,
    height: 24,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
});
