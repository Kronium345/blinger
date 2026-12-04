import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ApiError, IDENTITY_LABELS, type IdentityOption, type SelfIdentification } from '@/api';
import { Button } from '@/components/ui/button';
import { CheckboxRow } from '@/components/ui/checkbox-row';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { useSession } from '@/features/auth/session-provider';
import { SELF_ID_EXPLANATION } from '@/features/onboarding/steps/identity-step';
import { colors, radius, spacing } from '@/theme';

const selfIdKey = ['self-identification'] as const;
const consentsKey = ['consents'] as const;

const dateTime = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

/** Profile › Privacy: optional self-identification (change or withdraw), consent history, data notes. */
export function PrivacySettingsScreen() {
  const { api } = useSession();
  const selfId = useQuery({
    queryKey: selfIdKey,
    queryFn: () => api.me.getSelfIdentification(),
  });
  const consents = useQuery({
    queryKey: consentsKey,
    queryFn: () => api.me.consents(),
  });

  return (
    <Screen edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppText variant="title">Privacy</AppText>

        <View style={styles.card}>
          <AppText variant="heading" accessibilityRole="header">
            How you identify (optional)
          </AppText>
          {selfId.data ? (
            <SelfIdSection data={selfId.data} />
          ) : (
            <AppText color="textMuted">{selfId.isError ? 'Couldn’t load this.' : 'Loading…'}</AppText>
          )}
        </View>

        <View style={styles.card}>
          <AppText variant="heading" accessibilityRole="header">
            Consent history
          </AppText>
          {consents.data?.length ? (
            consents.data.map((c) => (
              <View key={c.id} style={styles.consent}>
                <AppText variant="label">Self-identification (version {c.version})</AppText>
                <AppText variant="caption" color="textMuted">
                  Given {dateTime(c.grantedAt)}
                  {c.withdrawnAt ? ` · withdrawn ${dateTime(c.withdrawnAt)}` : ' · active'}
                </AppText>
              </View>
            ))
          ) : (
            <AppText color="textMuted">{consents.isPending ? 'Loading…' : 'You haven’t given any optional consents.'}</AppText>
          )}
        </View>

        <View style={styles.card}>
          <AppText variant="heading" accessibilityRole="header">
            Your details
          </AppText>
          <AppText>• Location: used once, on your phone, to suggest your area. Blinger never stores your location.</AppText>
          <AppText>• Date of birth: private. Others only see your age.</AppText>
          <Button label="Read the Privacy Policy" variant="ghost" size="md" onPress={() => router.push('/privacy')} />
        </View>

        <Button label="Done" variant="secondary" onPress={() => router.back()} />
      </ScrollView>
    </Screen>
  );
}

function SelfIdSection({ data }: { data: SelfIdentification }) {
  const { api } = useSession();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [choice, setChoice] = useState<IdentityOption[]>(data.answer?.identities ?? []);

  const refresh = () =>
    Promise.all([queryClient.invalidateQueries({ queryKey: selfIdKey }), queryClient.invalidateQueries({ queryKey: consentsKey })]);

  const save = useMutation({
    mutationFn: () => api.me.saveSelfIdentification(choice, data.consentVersion),
    onSuccess: async () => {
      setEditing(false);
      await refresh();
    },
  });
  const withdraw = useMutation({
    mutationFn: () => api.me.withdrawSelfIdentification(),
    onSuccess: async () => {
      setConfirmWithdraw(false);
      setChoice([]);
      await refresh();
    },
  });
  const failure = save.error ?? withdraw.error;

  return (
    <View style={styles.section}>
      <AppText>
        {data.answer ? `You shared: ${data.answer.identities.map((i) => IDENTITY_LABELS[i]).join(' and ')}.` : 'Not shared.'}
      </AppText>
      {SELF_ID_EXPLANATION.map((line) => (
        <AppText key={line} variant="caption" color="textMuted">
          • {line}
        </AppText>
      ))}

      {editing ? (
        <>
          {data.options.map((option) => (
            <CheckboxRow
              key={option}
              label={IDENTITY_LABELS[option]}
              checked={choice.includes(option)}
              onToggle={() => setChoice((c) => (c.includes(option) ? c.filter((i) => i !== option) : [...c, option]))}
            />
          ))}
          <AppText variant="caption" color="textMuted">
            By saving, you give your explicit consent for Blinger to keep this answer for the purpose above.
          </AppText>
          <Button label="Save" size="md" onPress={() => save.mutate()} disabled={choice.length === 0} loading={save.isPending} />
          <Button label="Cancel" size="md" variant="ghost" onPress={() => setEditing(false)} />
        </>
      ) : confirmWithdraw ? (
        <>
          <AppText variant="label">This deletes your answer now. You can add it again later.</AppText>
          <Button label="Withdraw and delete" size="md" variant="danger" onPress={() => withdraw.mutate()} loading={withdraw.isPending} />
          <Button label="Keep it" size="md" variant="ghost" onPress={() => setConfirmWithdraw(false)} />
        </>
      ) : (
        <>
          <Button label={data.answer ? 'Change' : 'Add an answer'} size="md" variant="outline" onPress={() => setEditing(true)} />
          {data.answer ? <Button label="Withdraw and delete" size="md" variant="ghost" onPress={() => setConfirmWithdraw(true)} /> : null}
        </>
      )}
      {failure ? (
        <AppText variant="caption" color="danger" accessibilityRole="alert">
          {failure instanceof ApiError ? failure.message : 'Something went wrong. Please try again.'}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  section: { gap: spacing.sm },
  consent: { gap: spacing.xxs },
});
