import type { BlingerApi } from '../blinger-api';
import { ApiError, type AuthSession, type DiscoveryProfile, type SwipeDecision } from '../types';

import { DEMO_LIKED_YOU, DEMO_ME, DEMO_PROFILES } from './fixtures';

type MockOptions = {
  /** Simulated network latency in ms (0 in tests). */
  latencyMs?: number;
  profiles?: DiscoveryProfile[];
  likedYou?: Set<string>;
};

const DEFAULT_PAGE = 5;

/**
 * In-memory stand-in for api-blinger. It follows the same rules the server will
 * (decided and blocked members leave discovery, reciprocal likes match, reports
 * are accepted), so screens behave the same when switched to the HTTP API.
 * State resets when the app restarts.
 */
export function createMockApi({ latencyMs = 250, profiles = DEMO_PROFILES, likedYou = DEMO_LIKED_YOU }: MockOptions = {}): BlingerApi {
  const decided = new Map<string, SwipeDecision>();
  const blocked = new Set<string>();
  const reports: { targetId: string; reason: string }[] = [];

  const wait = () => (latencyMs > 0 ? new Promise((resolve) => setTimeout(resolve, latencyMs)) : Promise.resolve());

  const visible = () => profiles.filter((p) => !decided.has(p.id) && !blocked.has(p.id));

  const requireKnown = (targetId: string) => {
    if (!profiles.some((p) => p.id === targetId)) {
      throw new ApiError('That profile is no longer available.', 404, 'not_found');
    }
  };

  const demoSession = (provider: AuthSession['provider']): AuthSession => ({
    accessToken: `demo-access-${Date.now()}`,
    refreshToken: `demo-refresh-${Date.now()}`,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    userId: DEMO_ME.id,
    provider,
    isDemo: true,
  });

  return {
    auth: {
      // The mock trusts the provider token without verifying it. Verification is
      // api-blinger's job (Apple/Google public keys); never do it on the device.
      async signInWithProvider(provider, idToken) {
        await wait();
        if (!idToken) throw new ApiError('Sign-in was not completed.', 400, 'missing_token');
        return demoSession(provider);
      },
      async startDemoSession() {
        await wait();
        return demoSession('demo');
      },
      async refresh() {
        await wait();
        return demoSession('demo');
      },
      async signOut() {
        decided.clear();
        blocked.clear();
      },
    },
    me: {
      async getProfile() {
        await wait();
        return DEMO_ME;
      },
    },
    discovery: {
      async getCandidates({ cursor, limit = DEFAULT_PAGE }) {
        await wait();
        const pool = visible();
        const start = cursor ? Math.max(0, pool.findIndex((p) => p.id === cursor)) : 0;
        const items = pool.slice(start, start + limit);
        const next = pool[start + limit];
        return { items, nextCursor: next ? next.id : null };
      },
    },
    likes: {
      async decide(targetId, decision) {
        await wait();
        requireKnown(targetId);
        if (blocked.has(targetId)) throw new ApiError('That profile is no longer available.', 404, 'not_found');
        decided.set(targetId, decision);
        const matched = decision === 'like' && likedYou.has(targetId);
        return matched ? { matched, matchId: `match-${targetId}` } : { matched };
      },
    },
    safety: {
      async report({ targetId, reason }) {
        await wait();
        requireKnown(targetId);
        reports.push({ targetId, reason });
      },
      async block(targetId) {
        await wait();
        requireKnown(targetId);
        blocked.add(targetId);
      },
    },
  };
}
