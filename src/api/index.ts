import type { BlingerApi } from './blinger-api';
import { createHttpApi } from './http/http-api';
import { createMembershipStore } from './mock/membership-store';
import { createMockApi } from './mock/mock-api';
import { resolveApiUrl } from './server-url';
import { sessionBridge } from './session-bridge';

export type { BlingerApi } from './blinger-api';
export { sessionBridge, type SessionEvent } from './session-bridge';
export * from './types';
export { MOCK_EMAIL_CODE } from './mock/mock-api';

/**
 * "api" (api-blinger) or "mock" (fictional fixtures, no network). `.env.development` and
 * `.env.production` set "api"; `.env.local` may override. Unset means mock.
 */
export const dataSource: 'mock' | 'api' = process.env.EXPO_PUBLIC_DATA_SOURCE === 'api' ? 'api' : 'mock';

/** Which provider the signed-in session came from (the server's session doesn't say). */
let currentProvider: 'apple' | 'google' | 'email' = 'google';
export function setCurrentProvider(provider: 'apple' | 'google' | 'email') {
  currentProvider = provider;
}

/**
 * The mock "server" state for subscriptions and usage. The mock billing client writes simulated
 * store purchases here, exactly as RevenueCat would notify api-blinger.
 */
export const mockMembership = createMembershipStore();

const mock = createMockApi({ membership: mockMembership, getAccessToken: () => sessionBridge.accessToken() });

/** The real or mock backend, chosen once at start-up. Screens import only this. */
export const api: BlingerApi =
  dataSource === 'api'
    ? createHttpApi({ baseUrl: resolveApiUrl(), session: sessionBridge, currentProvider: () => currentProvider })
    : mock;

/** Demo sessions always use fixtures, even when the HTTP API is configured. */
export const demoApi: BlingerApi = mock;
