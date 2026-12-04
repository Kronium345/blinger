import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

import { mockMembership } from '@/api';

import { createMockBillingClient } from './mock-client';
import { createRevenueCatClient, revenueCatKey } from './revenuecat-client';
import type { BillingClient } from './types';

export * from './types';
export { billingErrorMessage } from './plans';
export type { MockScenario } from './mock-client';

/** "mock" (default) or "revenuecat". Set EXPO_PUBLIC_BILLING_SOURCE in .env.local. */
export const billingSource: 'mock' | 'revenuecat' = process.env.EXPO_PUBLIC_BILLING_SOURCE === 'revenuecat' ? 'revenuecat' : 'mock';

const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** True when the real SDK can run here: a native development or store build with a key. */
export const revenueCatAvailable = billingSource === 'revenuecat' && Platform.OS !== 'web' && !inExpoGo && revenueCatKey() !== null;

export const mockBilling = createMockBillingClient(mockMembership);
let realBilling: BillingClient | null = null;

/**
 * The billing client. RevenueCat when this is a native build with a key and
 * EXPO_PUBLIC_BILLING_SOURCE=revenuecat (demo sessions included, so the Test Store can be
 * exercised before real sign-in exists); otherwise the simulated store (Expo Go, web, tests).
 */
export function billingClient(): BillingClient {
  if (!revenueCatAvailable) return mockBilling;
  realBilling ??= createRevenueCatClient();
  return realBilling;
}
