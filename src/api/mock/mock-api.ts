import type { BlingerApi } from '../blinger-api';
import { ApiError, PASSWORD_MAX, PASSWORD_MIN, type AuthSession, type CoachResult, type CoachSuggestion, type DiscoveryProfile, type SwipeDecision } from '../types';

import { conversationCoachTemplates, datePlannerTemplates, profileCoachTemplates } from './coach-templates';
import { fitsEachOther } from '../audience';
import { DEMO_LIKED_YOU, DEMO_MATCHES, DEMO_ME, DEMO_PROFILES, DEMO_SHOW_ME } from './fixtures';
import { createMatchStore, type MatchStore } from './match-store';
import { createMembershipStore, type MembershipStore } from './membership-store';
import { MOCK_PROFILE_OPTIONS } from './profile-options';
import { createPhotoStore, type PhotoStore } from './photo-store';
import { createProfileStore, type ProfileStore } from './profile-store';

type MockOptions = {
  /** Simulated network latency in ms (0 in tests). */
  latencyMs?: number;
  profiles?: DiscoveryProfile[];
  likedYou?: Set<string>;
  /** Shared with the mock billing client so simulated purchases reach the "server". */
  membership?: MembershipStore;
  /** The current session's access token; the mock reads the fictional user ID from it. */
  getAccessToken?: () => string | null;
  /** Own profiles; the demo member starts onboarded, Apple/Google mock members start without one. */
  profileStore?: ProfileStore;
  /** Matches and Break the Ice; defaults to one seeded fictional match for the demo member. */
  matchStore?: MatchStore;
  photoStore?: PhotoStore;
};

const DEFAULT_PAGE = 5;
const MAX_COACH_INPUT = 1000;

/** Mock tokens look like `mock.<userId>.<signInTime>`. Anything else is the default demo member. */
export function mockUserIdFromToken(token: string | null | undefined) {
  const parts = token?.split('.') ?? [];
  return parts[0] === 'mock' && parts[1] ? parts[1] : DEMO_ME.id;
}

/** When the session was signed in (the server's `auth_time`); refreshes keep it. */
function mockSignInTime(token: string | null | undefined) {
  const t = Number(token?.split('.')[2]);
  return Number.isFinite(t) ? t : 0;
}
const RECENT_AUTH_MS = 10 * 60_000;
/** FICTIONAL: the one code the mock accepts for email sign-in. */
export const MOCK_EMAIL_CODE = '123456';

/**
 * In-memory stand-in for api-blinger. It follows the same rules the server will
 * (decided and blocked members leave discovery, reciprocal likes match, likes count against a
 * daily allowance, premium actions re-check the plan, Spark Coach shares one monthly allowance),
 * so screens behave the same when switched to the HTTP API. State is per account and resets
 * when the app restarts.
 */
export function createMockApi({
  latencyMs = 250,
  profiles = DEMO_PROFILES,
  likedYou = DEMO_LIKED_YOU,
  membership = createMembershipStore(),
  getAccessToken = () => null,
  profileStore = createProfileStore([DEMO_ME]),
  matchStore = createMatchStore({ profiles, seed: DEMO_MATCHES }),
  photoStore = createPhotoStore(),
}: MockOptions = {}): BlingerApi {
  const decidedByUser = new Map<string, Map<string, SwipeDecision>>();
  const blockedByUser = new Map<string, Set<string>>();
  const reports: { targetId: string; reason: string }[] = [];

  const wait = () => (latencyMs > 0 ? new Promise((resolve) => setTimeout(resolve, latencyMs)) : Promise.resolve());
  const userId = () => mockUserIdFromToken(getAccessToken());
  const decided = () => {
    const id = userId();
    // Seeded matches count as mutual likes already, so they never show in Discover.
    if (!decidedByUser.has(id)) decidedByUser.set(id, new Map(matchStore.matchedIds(id).map((m) => [m, 'like' as const])));
    return decidedByUser.get(id)!;
  };
  const blocked = () => {
    const id = userId();
    if (!blockedByUser.has(id)) blockedByUser.set(id, new Set());
    return blockedByUser.get(id)!;
  };

  /** The two-way gender rule, as on the server (fixtures' "Show me" lives in DEMO_SHOW_ME). */
  const fits = (p: DiscoveryProfile) => fitsEachOther(profileStore.audience(userId()), { gender: p.gender, showMe: DEMO_SHOW_ME[p.id] });
  // FICTIONAL email accounts for the mock, in memory only (gone when the app restarts).
  const emailAccounts = new Map<string, string>();
  const pendingSignUps = new Map<string, string>();
  const pendingResets = new Set<string>();
  const checkEmail = (email: string) => {
    const normalised = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalised)) throw new ApiError('Enter a valid email address.', 400, 'VALIDATION_ERROR');
    return normalised;
  };
  const checkPassword = (password: string) => {
    if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
      throw new ApiError('The request failed validation.', 400, 'VALIDATION_ERROR');
    }
  };
  const invalidCode = () => new ApiError('That code is wrong or has expired. Check it, or ask for a new one.', 400, 'INVALID_CODE');
  const emailSession = (normalised: string): AuthSession => ({
    ...session('email', `email-${normalised.replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`),
    email: normalised,
  });

  const visible = () => profiles.filter((p) => !decided().has(p.id) && !blocked().has(p.id) && fits(p));

  const requireKnown = (targetId: string) => {
    const profile = profiles.find((p) => p.id === targetId);
    if (!profile || blocked().has(targetId)) {
      throw new ApiError('This profile is no longer available.', 404, 'NOT_FOUND');
    }
    return profile;
  };
  /** Likes and undo also need the two-way rule (safety actions never do: anyone can be blocked). */
  const requireFit = (targetId: string) => {
    const profile = requireKnown(targetId);
    if (!fits(profile)) throw new ApiError('This profile is no longer available.', 404, 'NOT_FOUND');
    return profile;
  };

  const session = (provider: AuthSession['provider'], user: string, signedInAt = Date.now()): AuthSession => ({
    accessToken: `mock.${user}.${signedInAt}`,
    refreshToken: `mock-refresh.${user}.${signedInAt}`,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    userId: user,
    provider,
    isDemo: true,
  });

  async function coach(input: string, run: () => CoachSuggestion[], capability?: 'aiDatePlanner'): Promise<CoachResult> {
    await wait();
    if (!input.trim()) throw new ApiError('The request failed validation.', 400, 'VALIDATION_ERROR');
    if (input.length > MAX_COACH_INPUT) throw new ApiError('The request failed validation.', 400, 'VALIDATION_ERROR');
    if (capability) membership.requireCapability(userId(), capability);
    const id = userId();
    // Reserve before the (simulated) provider call, commit only on a valid result.
    membership.reserveAi(id);
    const suggestions = run();
    membership.commitAi(id);
    return { requestId: `mock-${Date.now().toString(36)}`, suggestions, demo: true };
  }

  return {
    auth: {
      // The mock trusts the provider token without verifying it. Verification is
      // api-blinger's job (Apple/Google public keys); never do it on the device.
      async signInWithProvider(provider, idToken) {
        await wait();
        if (!idToken) throw new ApiError('Sign-in was not completed.', 400, 'MISSING_TOKEN');
        return session(provider, `${provider}-member`);
      },
      // Same answers and errors as api-blinger. Codes are always MOCK_EMAIL_CODE (shown in mock builds).
      async signUp(email, password) {
        await wait();
        const normalised = checkEmail(email);
        checkPassword(password);
        if (!emailAccounts.has(normalised)) pendingSignUps.set(normalised, password);
      },
      async confirmSignUp(email, code) {
        await wait();
        const normalised = checkEmail(email);
        const password = pendingSignUps.get(normalised);
        if (code !== MOCK_EMAIL_CODE || password === undefined) throw invalidCode();
        pendingSignUps.delete(normalised);
        emailAccounts.set(normalised, password);
        return emailSession(normalised);
      },
      async signInWithPassword(email, password) {
        await wait();
        const normalised = checkEmail(email);
        if (emailAccounts.get(normalised) !== password) {
          throw new ApiError('Wrong email or password.', 401, 'INVALID_CREDENTIALS');
        }
        return emailSession(normalised);
      },
      async forgotPassword(email) {
        await wait();
        const normalised = checkEmail(email);
        if (emailAccounts.has(normalised)) pendingResets.add(normalised);
      },
      async resetPassword(email, code, password) {
        await wait();
        const normalised = checkEmail(email);
        checkPassword(password);
        if (code !== MOCK_EMAIL_CODE || !pendingResets.has(normalised)) throw invalidCode();
        pendingResets.delete(normalised);
        emailAccounts.set(normalised, password);
        return emailSession(normalised);
      },
      async startDemoSession() {
        await wait();
        return session('demo', DEMO_ME.id);
      },
      async refresh() {
        await wait();
        const token = getAccessToken();
        return session('demo', userId(), mockSignInTime(token) || Date.now());
      },
      async signOut() {
        // Server-side sign-out revokes the session; the member's data stays on the server.
      },
    },
    users: {
      async me() {
        await wait();
        const id = userId();
        return { id, billingId: membership.billingIdFor(id) };
      },
      async deleteMe() {
        await wait();
        const id = userId();
        // As on the server: deletion needs a sign-in from the last 10 minutes. Demo sessions are
        // always freshly started, so they pass.
        if (!id.startsWith('demo') && Date.now() - mockSignInTime(getAccessToken()) > RECENT_AUTH_MS) {
          throw new ApiError('Please sign in again to confirm this action.', 401, 'REAUTH_REQUIRED');
        }
        decidedByUser.delete(id);
        blockedByUser.delete(id);
        membership.forget(id);
        profileStore.forget(id);
        photoStore.forget(id);
      },
    },
    me: {
      async options() {
        await wait();
        return MOCK_PROFILE_OPTIONS;
      },
      async getProfile() {
        await wait();
        return profileStore.get(userId());
      },
      async saveProfile(input) {
        await wait();
        return profileStore.save(userId(), input);
      },
      async ageCheck(birthDate) {
        await wait();
        profileStore.ageCheck(userId(), birthDate);
      },
      async getSelfIdentification() {
        await wait();
        return profileStore.getSelfIdentification(userId());
      },
      async saveSelfIdentification(identities, consentVersion) {
        await wait();
        return profileStore.saveSelfIdentification(userId(), identities, consentVersion);
      },
      async withdrawSelfIdentification() {
        await wait();
        profileStore.withdrawSelfIdentification(userId());
      },
      async consents() {
        await wait();
        return profileStore.consents(userId());
      },
      photos: {
        async list() {
          await wait();
          return photoStore.list(userId());
        },
        async upload(file) {
          await wait();
          // Same rule as the server: photos come after the profile exists.
          profileStore.requireProfile(userId());
          const name = profileStore.get(userId()).displayName;
          return photoStore.upload(userId(), name, file);
        },
        async reorder(photoIds) {
          await wait();
          return photoStore.reorder(userId(), profileStore.get(userId()).displayName, photoIds);
        },
        async remove(photoId) {
          await wait();
          photoStore.remove(userId(), profileStore.get(userId()).displayName, photoId);
        },
      },
    },
    discovery: {
      async getCandidates({ cursor, limit = DEFAULT_PAGE }) {
        await wait();
        profileStore.requireProfile(userId());
        const pool = visible();
        const start = cursor ? Math.max(0, pool.findIndex((p) => p.id === cursor)) : 0;
        const items = pool.slice(start, start + limit);
        const next = pool[start + limit];
        return { items, nextCursor: next ? next.id : null };
      },
    },
    likes: {
      async decide(targetId, action) {
        await wait();
        profileStore.requireProfile(userId());
        requireFit(targetId);
        const id = userId();
        if (action === 'like') {
          membership.consumeLike(id);
          membership.clearLastPass(id);
        } else {
          membership.recordPass(id, targetId);
        }
        decided().set(targetId, action);
        const matched = action === 'like' && likedYou.has(targetId);
        return { matched, matchId: matched ? matchStore.create(id, targetId) : null };
      },
      async received() {
        await wait();
        profileStore.requireProfile(userId());
        const pending = profiles.filter((p) => likedYou.has(p.id) && !decided().has(p.id) && !blocked().has(p.id) && fits(p));
        return { count: pending.length, profiles: membership.canSeeIncomingLikes(userId()) ? pending : null };
      },
      async undo() {
        await wait();
        const targetId = membership.undo(userId());
        // A block or report since the pass makes it ineligible (safety actions are never undone).
        const profile = requireFit(targetId);
        decided().delete(targetId);
        return { profile };
      },
    },
    matches: {
      async list(cursor) {
        await wait();
        profileStore.requireProfile(userId());
        return matchStore.list(userId(), cursor, (other) => blocked().has(other));
      },
      async get(matchId) {
        await wait();
        profileStore.requireProfile(userId());
        return matchStore.get(userId(), matchId, (other) => blocked().has(other));
      },
      async answer(matchId, answer) {
        await wait();
        profileStore.requireProfile(userId());
        return matchStore.answer(userId(), matchId, answer, (other) => blocked().has(other));
      },
      async unmatch(matchId) {
        await wait();
        profileStore.requireProfile(userId());
        matchStore.unmatch(userId(), matchId);
      },
      async messages(matchId, page = {}) {
        await wait();
        profileStore.requireProfile(userId());
        return matchStore.messages(userId(), matchId, page, (other) => blocked().has(other));
      },
      async send(matchId, body, clientId) {
        await wait();
        profileStore.requireProfile(userId());
        return matchStore.send(userId(), matchId, body, clientId, (other) => blocked().has(other));
      },
      async unreadCount() {
        await wait();
        profileStore.requireProfile(userId());
        return matchStore.unreadCount(userId(), (other) => blocked().has(other));
      },
    },
    subscriptions: {
      async get() {
        await wait();
        return membership.subscription(userId());
      },
      async sync() {
        await wait();
        return membership.sync(userId());
      },
    },
    usage: {
      async get() {
        await wait();
        return membership.usage(userId());
      },
    },
    ai: {
      profileCoach: (input) => coach(input.bio, () => profileCoachTemplates(input)),
      conversationCoach: (input) => coach(input.context || input.sharedInterests.join(' '), () => conversationCoachTemplates(input)),
      datePlanner: (input) => coach(input.area, () => datePlannerTemplates(input), 'aiDatePlanner'),
    },
    safety: {
      async report({ targetId, reason }) {
        await wait();
        requireKnown(targetId);
        reports.push({ targetId, reason });
        // As on the server, a report also blocks, which ends any match.
        blocked().add(targetId);
        matchStore.endWith(userId(), targetId);
        membership.clearLastPass(userId(), targetId);
      },
      async block(targetId) {
        await wait();
        requireKnown(targetId);
        blocked().add(targetId);
        matchStore.endWith(userId(), targetId);
        membership.clearLastPass(userId(), targetId);
      },
    },
  };
}
