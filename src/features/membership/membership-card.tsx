import { router } from 'expo-router';
import { CircleAlert, CreditCard, RotateCcw, Sparkles } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { showBanner } from '@/lib/notifications/banner';
import { mockBilling } from '@/lib/billing';
import { colors, iconSize, radius, spacing } from '@/theme';

import { useMembershipContext } from './membership-provider';
import { statusLine } from './status-line';
import { useManageSubscription, useMembership, usePurchase, useRefreshMembership } from './use-membership';

/** Profile card: plan status, billing-issue banner, manage, restore and the way into Plus. */
export function MembershipCard() {
  const { billing } = useMembershipContext();
  const { subscription, isPlus, premiumUnavailable } = useMembership();
  const manage = useManageSubscription();
  const refresh = useRefreshMembership();
  const { state, restore } = usePurchase();
  const billingIssue = subscription?.state === 'billing_issue' || subscription?.state === 'grace_period';

  const openManage = async () => {
    if (!(await manage())) {
      showBanner({ title: 'Preview build', message: 'In the app store build this opens your store’s subscription settings.' });
    }
  };

  const simulate = (event: Parameters<typeof mockBilling.simulate>[0]) => {
    mockBilling.simulate(event);
    refresh();
  };

  return (
    <View style={styles.card}>
      <AppText variant="heading">Membership</AppText>
      <AppText variant="body">{statusLine(subscription, { unavailable: premiumUnavailable })}</AppText>
      {subscription?.stale ? (
        <AppText variant="caption" color="textMuted">
          Shown from your last confirmed check while we reconnect to the store.
        </AppText>
      ) : null}

      {billingIssue ? (
        <View style={styles.alert} accessibilityRole="alert">
          <CircleAlert size={iconSize.md} color={colors.danger} />
          <AppText variant="caption" style={styles.flex}>
            Your store couldn’t take the last payment. Update your payment method in your store’s subscription settings to
            keep Plus.
          </AppText>
        </View>
      ) : null}

      {isPlus ? (
        <Button label="Manage subscription" variant="outline" size="md" icon={CreditCard} onPress={openManage} />
      ) : (
        <Button label="See Blinger Plus" size="md" icon={Sparkles} onPress={() => router.push({ pathname: '/paywall', params: { reason: 'profile' } })} />
      )}
      <Button
        label={state.status === 'nothing_to_restore' ? 'No purchases found to restore' : 'Restore purchases'}
        variant="ghost"
        size="md"
        icon={RotateCcw}
        loading={state.status === 'restoring' || state.status === 'confirming'}
        onPress={restore}
      />

      {billing.kind === 'mock' && subscription && subscription.state !== 'never_subscribed' ? (
        <View style={styles.preview}>
          <AppText variant="caption" color="textMuted">
            Preview only: simulate what the store reports.
          </AppText>
          <View style={styles.row}>
            <Button label="Cancel renewal" variant="outline" size="md" onPress={() => simulate('cancel')} />
            <Button label="Payment problem" variant="outline" size="md" onPress={() => simulate('billing_issue')} />
            <Button label="Expire now" variant="outline" size="md" onPress={() => simulate('expire')} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  flex: { flex: 1 },
  alert: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.background },
  preview: { gap: spacing.xs, marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
