import { router, useLocalSearchParams } from 'expo-router';
import { Check, CircleCheck, Clock, RefreshCw, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { PlanEntry } from '@/api';
import { BlingerLogo } from '@/components/brand/blinger-logo';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { showBanner } from '@/lib/notifications/banner';
import { mockBilling, type BillingPlan, type MockScenario, type PlanKey } from '@/lib/billing';
import { colors, iconSize, radius, spacing, touchTarget } from '@/theme';

import { useMembershipContext } from './membership-provider';
import { useBillingPlans, useManageSubscription, useMembership, usePurchase } from './use-membership';

/** Why the paywall opened, so the matching benefit can lead. Never shown as pressure copy. */
type Reason = 'likes' | 'undo' | 'likes-you' | 'coach' | 'date-studio' | 'profile';

/** Benefit lines from the server's plan catalog; only what Plus actually adds is listed. */
export function benefits(plus: PlanEntry, free: PlanEntry, reason?: Reason) {
  const items: { key: Reason | 'other'; text: string }[] = [];
  const likes = { plus: plus.limits.likes.daily, free: free.limits.likes.daily };
  if (likes.plus !== undefined && likes.free !== undefined && likes.plus > likes.free) {
    items.push({ key: 'likes', text: `${likes.plus} likes a day (Free: ${likes.free})` });
  }
  if (plus.capabilities.incomingLikesList) items.push({ key: 'likes-you', text: 'See everyone who has liked you' });
  if (plus.capabilities.undoLastPass) {
    const perDay = plus.limits.undo.daily;
    items.push({ key: 'undo', text: `Undo an accidental pass${perDay ? `, up to ${perDay} a day` : ''}` });
  }
  if (plus.capabilities.expandedCuratedQueue) items.push({ key: 'other', text: 'More introductions in each Discover batch' });
  const coach = plus.limits.sparkCoach;
  if (coach.monthly !== undefined) {
    items.push({
      key: 'coach',
      text: `${coach.monthly} Spark Coach requests a month${coach.daily ? `, up to ${coach.daily} a day` : ''}${
        free.limits.sparkCoach.monthly !== undefined ? ` (Free: ${free.limits.sparkCoach.monthly})` : ''
      }`,
    });
  }
  if (plus.capabilities.aiDatePlanner && !free.capabilities.aiDatePlanner) items.push({ key: 'date-studio', text: 'AI date ideas in Date Studio' });
  // Lead with what the member was trying to do; the rest keep their order.
  return reason ? [...items.filter((i) => i.key === reason), ...items.filter((i) => i.key !== reason)] : items;
}

export function PaywallScreen() {
  const { reason } = useLocalSearchParams<{ reason?: Reason }>();
  const { billing } = useMembershipContext();
  const { subscription, isPlus } = useMembership();
  const plans = useBillingPlans();
  const { state, purchase, restore, retryConfirm, reset } = usePurchase();
  const manage = useManageSubscription();
  const [selected, setSelected] = useState<PlanKey>('quarterly');
  const busy = state.status === 'purchasing' || state.status === 'restoring' || state.status === 'confirming';
  const close = () => (router.canGoBack() ? router.back() : router.replace('/discover'));

  useEffect(() => {
    if (state.status === 'done') {
      showBanner({ title: 'Welcome to Blinger Plus', message: 'Your Plus features are ready.' });
      close();
    }
  }, [state.status]);

  const openManage = async () => {
    const opened = await manage();
    if (!opened) {
      showBanner({ title: 'Preview build', message: 'In the app store build this opens your store’s subscription settings.' });
    }
  };

  const catalog = subscription?.catalog;
  const selectedPlan = plans.data?.find((p) => p.key === selected) ?? plans.data?.[0];

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        <SafeAreaView edges={['top']} style={styles.hero}>
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close and continue with Blinger Free"
            hitSlop={8}
            style={styles.close}
          >
            <X size={iconSize.lg} color={colors.textInverse} />
          </Pressable>
          <BlingerLogo size={64} />
          <AppText variant="display" color="textInverse" align="center">
            Blinger Plus
          </AppText>
          <AppText variant="body" color="textInverse" align="center" style={styles.heroCopy}>
            More room to meet the right people. Everything that keeps you safe stays free.
          </AppText>
        </SafeAreaView>

        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          {isPlus ? (
            <PlusStatus expiresAt={subscription?.expiresAt ?? null} willRenew={subscription?.willRenew ?? null} onManage={openManage} />
          ) : (
            <>
              {catalog ? (
                <View style={styles.benefits} accessibilityRole="list">
                  {benefits(catalog.plus, catalog.free, reason).map((b) => (
                    <View key={b.text} style={styles.benefit}>
                      <Check size={iconSize.md} color={colors.like} strokeWidth={2.5} />
                      <AppText variant="body" style={styles.flex}>
                        {b.text}
                      </AppText>
                    </View>
                  ))}
                </View>
              ) : (
                <ActivityIndicator color={colors.primary} accessibilityLabel="Loading Blinger Plus" />
              )}

              {billing.kind === 'mock' ? <PreviewNotice /> : null}

              {plans.isPending ? (
                <ActivityIndicator color={colors.primary} accessibilityLabel="Loading prices" style={styles.loading} />
              ) : plans.isError || !plans.data?.length ? (
                <View style={styles.notice} accessibilityRole="alert">
                  <AppText variant="bodyStrong">Prices aren’t available right now</AppText>
                  <AppText variant="caption" color="textMuted">
                    Check your connection. Nothing has been charged.
                  </AppText>
                  <Button label="Try again" variant="outline" size="md" icon={RefreshCw} onPress={() => plans.refetch()} />
                </View>
              ) : (
                <View style={styles.plans} accessibilityRole="radiogroup" accessibilityLabel="Choose a plan">
                  {plans.data.map((plan) => (
                    <PlanCard key={plan.key} plan={plan} selected={plan.key === selectedPlan?.key} onSelect={() => setSelected(plan.key)} />
                  ))}
                </View>
              )}

              <PurchaseStatus state={state} onRetry={retryConfirm} onDismiss={reset} />

              <Button
                label={selectedPlan ? `Continue: ${selectedPlan.billedLabel}` : 'Continue'}
                loading={busy}
                disabled={!selectedPlan || busy}
                onPress={() => selectedPlan && purchase(selectedPlan.key)}
              />
              {selectedPlan ? (
                <AppText variant="caption" color="textMuted" style={styles.terms}>
                  {selectedPlan.renewalTerms}
                </AppText>
              ) : null}

              <Button label="Continue with Blinger Free" variant="ghost" onPress={close} />
            </>
          )}

          <View style={styles.links}>
            <TextLink label="Restore purchases" onPress={restore} disabled={busy} />
            <TextLink label="Manage subscription" onPress={openManage} />
          </View>
          <View style={styles.links}>
            <TextLink label="Terms of Use" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'terms' } })} />
            <TextLink label="Privacy Policy" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'privacy' } })} />
          </View>
          <AppText variant="caption" color="textMuted" align="center">
            Always free: discovery, matching, messaging, Break the Ice, reporting, blocking, privacy controls and account
            deletion.
          </AppText>
        </SafeAreaView>
      </ScrollView>
    </View>
  );
}

function PlanCard({ plan, selected, onSelect }: { plan: BillingPlan; selected: boolean; onSelect: () => void }) {
  const title = plan.periodMonths === 1 ? 'Monthly' : `Every ${plan.periodLabel}`;
  const description = [`${title}, ${plan.billedLabel}`, plan.perMonth ? `works out at ${plan.perMonth} a month` : null]
    .filter(Boolean)
    .join(', ');
  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={description}
      style={[styles.plan, selected && styles.planSelected]}
    >
      <View style={[styles.radio, selected && styles.radioSelected]}>{selected ? <View style={styles.radioDot} /> : null}</View>
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="caption" color="textMuted">
          Billed {plan.billedLabel}
        </AppText>
      </View>
      <View style={styles.planPrice}>
        <AppText variant="heading">{plan.price}</AppText>
        {plan.perMonth ? (
          <AppText variant="caption" color="textMuted">
            {plan.perMonth}/month
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

function PurchaseStatus({
  state,
  onRetry,
  onDismiss,
}: {
  state: ReturnType<typeof usePurchase>['state'];
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const content = (() => {
    switch (state.status) {
      case 'confirming':
        return { icon: Clock, title: 'Confirming your membership…', body: 'Your payment went through. This usually takes a few seconds.' };
      case 'timeout':
        return {
          icon: Clock,
          title: 'Payment received, still confirming',
          body: 'Plus will unlock as soon as it’s confirmed. You won’t be charged twice.',
          action: <Button label="Check again" size="md" variant="outline" icon={RefreshCw} onPress={onRetry} />,
        };
      case 'pending':
        return {
          icon: Clock,
          title: 'Waiting for approval',
          body: 'The purchase needs approval (for example Ask to Buy) or the payment is still processing. Plus unlocks once it completes.',
          action: <Button label="OK" size="md" variant="ghost" onPress={onDismiss} />,
        };
      case 'nothing_to_restore':
        return {
          icon: CircleCheck,
          title: 'No purchases to restore',
          body: 'This store account has no Blinger Plus subscription.',
          action: <Button label="OK" size="md" variant="ghost" onPress={onDismiss} />,
        };
      case 'error':
        return { icon: X, title: 'That didn’t go through', body: state.message, action: <Button label="OK" size="md" variant="ghost" onPress={onDismiss} /> };
      default:
        return null;
    }
  })();
  if (!content) return null;
  const Icon = content.icon;
  return (
    <View style={styles.notice} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <View style={styles.noticeHead}>
        <Icon size={iconSize.md} color={colors.text} />
        <AppText variant="bodyStrong" style={styles.flex}>
          {content.title}
        </AppText>
      </View>
      <AppText variant="caption" color="textMuted">
        {content.body}
      </AppText>
      {content.action}
    </View>
  );
}

function PlusStatus({ expiresAt, willRenew, onManage }: { expiresAt: string | null; willRenew: boolean | null; onManage: () => void }) {
  const date = expiresAt ? new Date(expiresAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  return (
    <View style={styles.notice}>
      <View style={styles.noticeHead}>
        <CircleCheck size={iconSize.md} color={colors.like} />
        <AppText variant="bodyStrong">You’re on Blinger Plus</AppText>
      </View>
      {date ? (
        <AppText variant="caption" color="textMuted">
          {willRenew === false ? `Plus ends on ${date} and won’t renew.` : `Renews on ${date}.`}
        </AppText>
      ) : null}
      <Button label="Manage subscription" variant="outline" size="md" onPress={onManage} />
    </View>
  );
}

const SCENARIOS: { key: MockScenario; label: string }[] = [
  { key: 'success', label: 'Succeeds' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'pending', label: 'Pending' },
  { key: 'store_error', label: 'Fails' },
];

/** Shown only with the simulated store, so preview prices are never mistaken for real ones. */
function PreviewNotice() {
  const [scenario, setScenario] = useState<MockScenario>(mockBilling.scenario());
  return (
    <View style={styles.preview}>
      <AppText variant="caption" color="textMuted">
        Preview: simulated store, no real payment. Real prices come from the App Store or Google Play.
      </AppText>
      <View style={styles.scenarios} accessibilityRole="radiogroup" accessibilityLabel="Simulated purchase result">
        {SCENARIOS.map((s) => (
          <Pressable
            key={s.key}
            onPress={() => {
              mockBilling.setScenario(s.key);
              setScenario(s.key);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: scenario === s.key }}
            style={[styles.scenario, scenario === s.key && styles.scenarioOn]}
          >
            <AppText variant="caption" color={scenario === s.key ? 'onSecondary' : 'text'}>
              {s.label}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function TextLink({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled }} style={styles.link}>
      <AppText variant="label" color="text" style={styles.underline}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1 },
  flex: { flex: 1 },
  hero: {
    backgroundColor: colors.surfaceInverse,
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xxl,
  },
  close: {
    alignSelf: 'flex-end',
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  heroCopy: { maxWidth: 360 },
  sheet: {
    flexGrow: 1,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    marginTop: -radius.xl,
    padding: spacing.screen,
    gap: spacing.lg,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  benefits: { gap: spacing.sm },
  benefit: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  loading: { paddingVertical: spacing.lg },
  plans: { gap: spacing.sm },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 72,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
  },
  planSelected: { borderColor: colors.primary },
  planPrice: { alignItems: 'flex-end' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: radius.pill, backgroundColor: colors.primary },
  notice: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface },
  noticeHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  terms: { marginTop: -spacing.sm },
  links: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: spacing.lg },
  link: { minHeight: touchTarget, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  preview: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderStrong, borderStyle: 'dashed' },
  scenarios: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  scenario: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  scenarioOn: { backgroundColor: colors.secondary },
});
