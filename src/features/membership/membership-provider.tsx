import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';

import { dataSource, mockMembership } from '@/api';
import { useSession } from '@/features/auth/session-provider';
import { billingClient, type BillingClient } from '@/lib/billing';

export const membershipKeys = {
  all: (userId: string) => ['membership', userId] as const,
  subscription: (userId: string) => ['membership', userId, 'subscription'] as const,
  usage: (userId: string) => ['membership', userId, 'usage'] as const,
  received: (userId: string) => ['membership', userId, 'likes-received'] as const,
  plans: (userId: string) => ['membership', userId, 'plans'] as const,
};

type MembershipContextValue = {
  billing: BillingClient;
  /** The billing UUID the store is currently logged in as; null until identified. */
  billingId: string | null;
};

const MembershipContext = createContext<MembershipContextValue | null>(null);

/**
 * Keeps the store customer in step with the Blinger account:
 *  - signed in: fetch the opaque billing UUID from api-blinger, then `logIn` the store customer
 *    (RevenueCat switches customers on account change);
 *  - signed out: `logOut`, so the next account never sees this one's purchases.
 * Store change events only prompt a refetch from api-blinger; they never grant access.
 */
export function MembershipProvider({ children }: { children: ReactNode }) {
  const { status, session, api } = useSession();
  const queryClient = useQueryClient();
  const billing = useMemo(() => billingClient(), []);
  // Stored with the user it belongs to, so a previous account's billing ID is never used.
  const [linked, setLinked] = useState<{ userId: string; billingId: string } | null>(null);
  const userId = session?.userId ?? null;
  const billingId = status === 'signed-in' && linked && linked.userId === userId ? linked.billingId : null;

  useEffect(() => {
    let cancelled = false;
    if (status === 'signed-in' && userId) {
      api.users
        .me()
        .then(async ({ billingId: id }) => {
          await billing.logIn(id);
          if (!cancelled) setLinked({ userId, billingId: id });
        })
        .catch(() => {
          // Without a billing ID the paywall stays in its loading/error state; free features work.
        });
    } else if (status === 'signed-out') {
      billing.logOut().catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [status, userId, api, billing]);

  useEffect(() => {
    if (!userId) return;
    return billing.onChange((entitlement) => {
      // Mock server only: stand in for RevenueCat's webhook when the real SDK (Test Store in a
      // development build) is used without api-blinger. The real server never takes this path.
      if (dataSource === 'mock' && billing.kind === 'revenuecat' && billingId) {
        mockMembership.mirrorStore(billingId, entitlement);
      }
      queryClient.invalidateQueries({ queryKey: membershipKeys.all(userId) });
    });
  }, [billing, billingId, queryClient, userId]);

  const value = useMemo(() => ({ billing, billingId }), [billing, billingId]);
  return <MembershipContext value={value}>{children}</MembershipContext>;
}

export function useMembershipContext() {
  const value = use(MembershipContext);
  if (!value) throw new Error('useMembershipContext must be used inside <MembershipProvider>.');
  return value;
}
