import type { BlingerApi } from './blinger-api';
import { createHttpApi } from './http/http-api';
import { createMockApi } from './mock/mock-api';
import { createMembershipStore } from './mock/membership-store';

export type { BlingerApi } from './blinger-api';
export * from './types';

/** "mock" (default) or "api". Set EXPO_PUBLIC_DATA_SOURCE in .env.local. */
export const dataSource: 'mock' | 'api' = process.env.EXPO_PUBLIC_DATA_SOURCE === 'api' ? 'api' : 'mock';

let accessToken: string | null = null;

/** Called by the session provider whenever the session changes. */
export function setAccessToken(token: string | null) {
  accessToken = token;
}

/**
 * The mock "server" state for subscriptions and usage. The mock billing client writes simulated
 * store purchases here, exactly as RevenueCat would notify api-blinger.
 */
export const mockMembership = createMembershipStore();

const mock = createMockApi({ membership: mockMembership, getAccessToken: () => accessToken });

function selectApi(): BlingerApi {
  if (dataSource === 'api') {
    const baseUrl = process.env.EXPO_PUBLIC_API_URL;
    if (!baseUrl) {
      console.warn('[api] EXPO_PUBLIC_DATA_SOURCE=api but EXPO_PUBLIC_API_URL is empty; using mock data.');
      return mock;
    }
    return createHttpApi({ baseUrl, getAccessToken: () => accessToken });
  }
  return mock;
}

/** The real or mock backend, chosen once at start-up. Screens import only this. */
export const api: BlingerApi = selectApi();

/** Demo sessions always use fixtures, even when the HTTP API is configured. */
export const demoApi: BlingerApi = mock;
