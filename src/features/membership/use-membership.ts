import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useCallback, useState } from 'react';
import { Linking, Platform } from 'react-native';

import { ApiError, dataSource, type Subscription } from '@/api';
import { useSession } from '@/features/auth/session-provider';
import { BillingError, billingErrorMessage, type PlanKey } from '@/lib/billing';

import { confirmPlus } from './confirm-plus';
import { membershipKeys, useMembershipContext } from './membership-provider';

/** Server-verified subscription and usage. `isPlus` comes only from api-blinger. */
export function useMembership() {
  const { api, session } = useSession();
  const userId = session?.userId ?? 'signed-out';

  const subscription = useQuery({
    queryKey: membershipKeys.subscription(userId),
    queryFn: () => api.subscriptions.get(),
    enabled: !!session,
    staleTime: 60_000,
    // 503 PREMIUM_STATE_UNAVAILABLE says "try again shortly"; don't hammer the server meanwhile.
    retry: (count, error) => !(error instanceof ApiError && error.code === 'PREMIUM_STATE_UNAVAILABLE') && count < 2,
  });
  const usage = useQuery({
    queryKey: membershipKeys.usage(userId),
    queryFn: () => api.usage.get(),
    enabled: !!session,
    staleTime: 30_000,
  });

  return {
    subscription: subscription.data ?? null,
    usage: usage.data ?? null,
    isPlus: subscription.data?.plan === 'plus',
    isLoading: subscription.isPending,
    error: subscription.error,
    /** The server couldn't confirm the plan just now (premium is off, free features carry on). */
    premiumUnavailable: subscription.error instanceof ApiError && subscription.error.code === 'PREMIUM_STATE_UNAVAILABLE',
    refetch: () => Promise.all([subscription.refetch(), usage.refetch()]),
  };
}

/** Refreshes everything that depends on the plan or allowances after a change. */
export function useRefreshMembership() {
  const { session } = useSession();
  const queryClient = useQueryClient();
  return useCallback(() => {
    if (!session) return Promise.resolve();
    return queryClient.invalidateQueries({ queryKey: membershipKeys.all(session.userId) });
  }, [queryClient, session]);
}

export function useBillingPlans() {
  const { billing, billingId } = useMembershipContext();
  const { session } = useSession();
  return useQuery({
    queryKey: [...membershipKeys.plans(session?.userId ?? 'signed-out'), billingId],
    queryFn: () => billing.getPlans(),
    enabled: !!billingId,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export type PurchaseState =
  | { status: 'idle' }
  | { status: 'purchasing'; plan: PlanKey }
  | { status: 'restoring' }
  /** Store took the payment; waiting for api-blinger to verify it. */
  | { status: 'confirming' }
  | { status: 'done' }
  /** Needs approval (Ask to Buy, Play pending payment). No access until it completes. */
  | { status: 'pending' }
  /** Paid, but the server hasn't confirmed yet. */
  | { status: 'timeout' }
  | { status: 'nothing_to_restore' }
  | { status: 'error'; message: string };

/** Purchase and restore, each followed by server confirmation. */
export function usePurchase() {
  const { api, session } = useSession();
  const { billing } = useMembershipContext();
  const queryClient = useQueryClient();
  const [state, setState] = useState<PurchaseState>({ status: 'idle' });

  const confirm = useCallback(async () => {
    setState({ status: 'confirming' });
    const confirmed = await confirmPlus({ sync: () => api.subscriptions.sync(), get: () => api.subscriptions.get() });
    if (session) {
      if (confirmed) queryClient.setQueryData<Subscription>(membershipKeys.subscription(session.userId), confirmed);
      await queryClient.invalidateQueries({ queryKey: membershipKeys.all(session.userId) });
    }
    if (confirmed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setState({ status: 'done' });
    } else {
      setState({ status: 'timeout' });
    }
  }, [api, queryClient, session]);

  const fail = (e: unknown) =>
    setState({ status: 'error', message: e instanceof BillingError ? e.message : billingErrorMessage('unknown') });

  const purchase = useCallback(
    async (plan: PlanKey) => {
      // The simulated store only talks to the in-app mock; api-blinger would never see the purchase.
      if (dataSource === 'api' && billing.kind === 'mock' && !session?.isDemo) {
        return setState({
          status: 'error',
          message: 'Purchases need a development or store build with RevenueCat. Nothing was charged.',
        });
      }
      setState({ status: 'purchasing', plan });
      try {
        const outcome = await billing.purchase(plan);
        if (outcome.status === 'cancelled') return setState({ status: 'idle' });
        if (outcome.status === 'pending') return setState({ status: 'pending' });
        await confirm();
      } catch (e) {
        fail(e);
      }
    },
    [billing, confirm, session?.isDemo],
  );

  const restore = useCallback(async () => {
    setState({ status: 'restoring' });
    try {
      const { restored } = await billing.restore();
      if (!restored) return setState({ status: 'nothing_to_restore' });
      await confirm();
    } catch (e) {
      fail(e);
    }
  }, [billing, confirm]);

  return { state, purchase, restore, retryConfirm: confirm, reset: () => setState({ status: 'idle' }) };
}

const STORE_SUBSCRIPTIONS_URL = Platform.select({
  ios: 'https://apps.apple.com/account/subscriptions',
  android: 'https://play.google.com/store/account/subscriptions',
  default: null,
});

/** Opens the store page to change or cancel the subscription. Returns false when there is none. */
export function useManageSubscription() {
  const { billing } = useMembershipContext();
  return useCallback(async () => {
    const url = (await billing.managementUrl()) ?? (billing.kind === 'revenuecat' ? STORE_SUBSCRIPTIONS_URL : null);
    if (!url) return false;
    await Linking.openURL(url);
    return true;
  }, [billing]);
}
