import { File } from 'expo-file-system';
import type { BlingerApi } from '../blinger-api';
import type { SessionEvent } from '../session-bridge';
import {
  ApiError,
  type AuthProvider,
  type AuthSession,
  type CoachResult,
  type CoachSuggestion,
  type DecisionResult,
  type DiscoveryProfile,
  type ChatMessage,
  type Icebreaker,
  type MatchDetail,
  type MatchSummary,
  type ConsentRecord,
  type MyPhoto,
  type MyProfile,
  type PhotoFile,
  type ProfileOptions,
  type SelfIdentification,
  type Page,
  type ReceivedLikes,
  type Subscription,
  type Usage,
  type UserAccount,
} from '../types';

type HttpOptions = {
  /** api-blinger origin, e.g. https://api-blinger.onrender.com (the client adds /api/v1). */
  baseUrl: string;
  session: {
    accessToken: () => string | null;
    refreshToken: () => string | null;
    emit: (event: SessionEvent) => void;
  };
  /** Which provider the current session came from (kept across refreshes). */
  currentProvider?: () => Exclude<AuthProvider, 'demo'>;
  fetchImpl?: typeof fetch;
};

type ErrorBody = { error?: { message?: string; code?: string; requestId?: string; details?: unknown } };

/** POST /auth/:provider and /auth/refresh response. */
export type ServerSession = {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  tokenType: 'Bearer';
  userId: string;
};

/** An email session keeps the normalised address (SecureStore only), for re-auth before deletion. */
const emailSession = (s: ServerSession, email: string) => toAuthSession(s, 'email', email.trim().toLowerCase());

export function toAuthSession(s: ServerSession, provider: Exclude<AuthProvider, 'demo'>, email?: string): AuthSession {
  return {
    ...(provider === 'email' && email ? { email } : {}),
    accessToken: s.accessToken,
    refreshToken: s.refreshToken,
    expiresAt: s.accessTokenExpiresAt,
    userId: s.userId,
    provider,
    isDemo: false,
  };
}

/** Random key for retry-safe mutations (likes, AI). Not a secret, so Math.random is fine. */
export function idempotencyKey() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// --- Spark Coach outputs → the app's suggestion list ---------------------------------------
type ProfileCoachOut = { options: { text: string; explanation: string }[] };
type ConversationCoachOut = { suggestions: string[] };
type DatePlannerOut = { ideas: { title: string; description: string; estimatedCostPerPerson: string }[] };

const coachResult = (suggestions: CoachSuggestion[]): CoachResult => ({
  requestId: idempotencyKey(),
  suggestions,
  demo: false,
});
export const mapProfileCoach = (o: ProfileCoachOut) =>
  coachResult(o.options.map((x, i) => ({ id: `p${i}`, text: x.text, note: x.explanation })));
export const mapConversationCoach = (o: ConversationCoachOut) =>
  coachResult(o.suggestions.map((text, i) => ({ id: `c${i}`, text })));
export const mapDatePlanner = (o: DatePlannerOut) =>
  coachResult(o.ideas.map((x, i) => ({ id: `d${i}`, text: `${x.title}: ${x.description}`, estimatedCost: x.estimatedCostPerPerson })));

/**
 * api-blinger client. Base path `/api/v1`; success bodies are `{ data, meta? }`, errors are
 * `{ error: { code, message, details?, requestId } }`. An expired access token is refreshed once
 * (one refresh shared by concurrent requests) and the request retried; if the server ends the
 * session, the session provider is told to sign out. No secrets live here.
 */
const PHOTO_PATH = /^\/api\/v1\/photos\//;

/**
 * The server returns photo URLs as signed paths relative to its origin. Turn every `url` / `thumbUrl`
 * that is such a path into an absolute URL, wherever it sits in the payload.
 */
export function absolutePhotoUrls<T>(data: T, origin: string): T {
  if (Array.isArray(data)) return data.map((item: unknown) => absolutePhotoUrls(item, origin)) as T;
  if (data === null || typeof data !== 'object') return data;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    out[key] =
      (key === 'url' || key === 'thumbUrl') && typeof value === 'string' && PHOTO_PATH.test(value)
        ? `${origin}${value}`
        : absolutePhotoUrls(value, origin);
  }
  return out as T;
}

/**
 * Multipart body for one photo. The global `fetch` in this SDK is Expo's, which refuses React Native's
 * `{ uri, name, type }` parts ("Unsupported FormDataPart implementation"); an expo-file-system `File`
 * implements Blob (`bytes()`, `name`, `type`), so the local JPEG is read and sent as one part.
 */
export function photoFormData(file: PhotoFile): FormData {
  const form = new FormData();
  form.append('photo', new File(file.uri) as unknown as Blob, file.name);
  return form;
}

export function createHttpApi({ baseUrl, session, currentProvider = () => 'google', fetchImpl = fetch }: HttpOptions): BlingerApi {
  const origin = baseUrl.replace(/\/+$/, '').replace(/\/api\/v1$/, '');
  const root = `${origin}/api/v1`;
  let refreshing: Promise<boolean> | null = null;

  async function send(method: string, path: string, headers: Record<string, string>, body: unknown) {
    try {
      const payload = body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body);
      return await fetchImpl(`${root}${path}`, { method, headers, body: payload });
    } catch (error) {
      // The real cause (DNS, TLS, a multipart body fetch refused) only reaches the dev console.
      if (__DEV__) console.warn(`[api] ${method} ${path} failed:`, error instanceof Error ? error.message : error);
      throw new ApiError('Can’t reach Blinger right now. Check your connection and try again.', 0, 'NETWORK');
    }
  }

  async function parse<T>(response: Response): Promise<T> {
    if (response.status === 204) return undefined as T;
    const payload = (await response.json().catch(() => null)) as ({ data?: T } & ErrorBody) | null;
    if (!response.ok) {
      const retryAfter = Number(response.headers.get('Retry-After')) || undefined;
      throw new ApiError(
        payload?.error?.message ?? 'Something went wrong.',
        response.status,
        payload?.error?.code,
        payload?.error?.details,
        retryAfter,
      );
    }
    return absolutePhotoUrls(payload?.data as T, origin);
  }

  /** True when a new access token is in place. Only a 401 from the server ends the session. */
  function refreshOnce(): Promise<boolean> {
    refreshing ??= (async () => {
      const refreshToken = session.refreshToken();
      if (!refreshToken) return false;
      const response = await send('POST', '/auth/refresh', { Accept: 'application/json', 'Content-Type': 'application/json' }, { refreshToken });
      if (response.status === 401) {
        session.emit({ type: 'expired' });
        return false;
      }
      const next = await parse<ServerSession>(response);
      session.emit({ type: 'refreshed', session: toAuthSession(next, currentProvider()) });
      return true;
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function request<T>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    { body, auth = true, idempotent = false }: { body?: unknown; auth?: boolean; idempotent?: boolean } = {},
  ): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    // FormData sets its own multipart Content-Type with the boundary.
    if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    // One key per logical request, reused on the retry after a refresh so nothing is charged twice.
    if (idempotent) headers['Idempotency-Key'] = idempotencyKey();
    const withToken = () => {
      const token = auth ? session.accessToken() : null;
      return token ? { ...headers, Authorization: `Bearer ${token}` } : headers;
    };

    let response = await send(method, path, withToken(), body);
    if (auth && response.status === 401) {
      const payload = (await response.clone().json().catch(() => null)) as ErrorBody | null;
      // REAUTH_REQUIRED needs a real sign-in, not a refresh.
      if (payload?.error?.code !== 'REAUTH_REQUIRED' && (await refreshOnce())) {
        response = await send(method, path, withToken(), body);
      }
    }
    return parse<T>(response);
  }

  return {
    auth: {
      signInWithProvider: async (provider, idToken) =>
        toAuthSession(await request<ServerSession>('POST', `/auth/${provider}`, { body: { idToken }, auth: false }), provider),
      startDemoSession: () => Promise.reject(new ApiError('Demo mode uses the mock API.', 400, 'DEMO_UNAVAILABLE')),
      refresh: async (refreshToken) =>
        toAuthSession(await request<ServerSession>('POST', '/auth/refresh', { body: { refreshToken }, auth: false }), currentProvider()),
      signUp: async (email, password) => {
        await request<{ sent: true }>('POST', '/auth/email/signup', { body: { email: email.trim(), password }, auth: false });
      },
      confirmSignUp: async (email, code) =>
        emailSession(await request<ServerSession>('POST', '/auth/email/signup/confirm', { body: { email: email.trim(), code }, auth: false }), email),
      signInWithPassword: async (email, password) =>
        emailSession(await request<ServerSession>('POST', '/auth/email/signin', { body: { email: email.trim(), password }, auth: false }), email),
      forgotPassword: async (email) => {
        await request<{ sent: true }>('POST', '/auth/email/forgot', { body: { email: email.trim() }, auth: false });
      },
      resetPassword: async (email, code, password) =>
        emailSession(
          await request<ServerSession>('POST', '/auth/email/reset', { body: { email: email.trim(), code, password }, auth: false }),
          email,
        ),
      signOut: async (refreshToken) => {
        if (refreshToken) await request<void>('POST', '/auth/logout', { body: { refreshToken }, auth: false });
      },
    },
    users: {
      me: () => request<UserAccount>('GET', '/users/me'),
      deleteMe: () => request<void>('DELETE', '/users/me'),
    },
    me: {
      options: () => request<ProfileOptions>('GET', '/profiles/options'),
      getProfile: () => request<MyProfile>('GET', '/profiles/me'),
      saveProfile: (input) => request<MyProfile>('PUT', '/profiles/me', { body: input }),
      ageCheck: (birthDate) => request<void>('POST', '/profiles/me/age-check', { body: { birthDate } }),
      getSelfIdentification: () => request<SelfIdentification>('GET', '/me/self-identification'),
      saveSelfIdentification: (identities, consentVersion) =>
        request<SelfIdentification>('PUT', '/me/self-identification', { body: { identities, consentVersion } }),
      withdrawSelfIdentification: () => request<void>('DELETE', '/me/self-identification'),
      consents: async () => (await request<{ items: ConsentRecord[] }>('GET', '/me/consents')).items,
      photos: {
        list: async () => (await request<{ items: MyPhoto[] }>('GET', '/profiles/me/photos')).items,
        upload: (file) => request<MyPhoto>('POST', '/profiles/me/photos', { body: photoFormData(file), idempotent: true }),
        reorder: async (photoIds) => (await request<{ items: MyPhoto[] }>('PUT', '/profiles/me/photos/order', { body: { photoIds } })).items,
        remove: (photoId) => request<void>('DELETE', `/profiles/me/photos/${encodeURIComponent(photoId)}`),
      },
    },
    discovery: {
      getCandidates: ({ cursor, limit }) => {
        const query = new URLSearchParams();
        if (cursor) query.set('cursor', cursor);
        if (limit) query.set('limit', String(limit));
        const qs = query.toString();
        return request<Page<DiscoveryProfile>>('GET', `/discovery${qs ? `?${qs}` : ''}`);
      },
    },
    likes: {
      decide: (targetId, action) => request<DecisionResult>('POST', '/likes', { body: { targetId, action }, idempotent: true }),
      received: () => request<ReceivedLikes>('GET', '/likes/received'),
      undo: () => request<{ profile: DiscoveryProfile }>('POST', '/likes/undo', { idempotent: true }),
    },
    matches: {
      list: (cursor) => request<Page<MatchSummary>>('GET', `/matches${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`),
      get: (matchId) => request<MatchDetail>('GET', `/matches/${encodeURIComponent(matchId)}`),
      answer: (matchId, answer) =>
        request<Icebreaker>('PUT', `/matches/${encodeURIComponent(matchId)}/icebreaker`, { body: { answer }, idempotent: true }),
      unmatch: async (matchId) => {
        await request<void>('POST', `/matches/${encodeURIComponent(matchId)}/unmatch`, { idempotent: true });
      },
      messages: (matchId, page = {}) => {
        const query = new URLSearchParams();
        if (page.before) query.set('before', page.before);
        if (page.after) query.set('after', page.after);
        const qs = query.toString();
        return request<Page<ChatMessage>>('GET', `/matches/${encodeURIComponent(matchId)}/messages${qs ? `?${qs}` : ''}`);
      },
      // The clientId makes the send retry-safe, so no Idempotency-Key is needed.
      send: (matchId, body, clientId) =>
        request<ChatMessage>('POST', `/matches/${encodeURIComponent(matchId)}/messages`, { body: { body, clientId } }),
      unreadCount: async () => (await request<{ count: number }>('GET', '/matches/unread-count')).count,
    },
    subscriptions: {
      get: () => request<Subscription>('GET', '/subscriptions/me'),
      sync: () => request<Subscription>('POST', '/subscriptions/sync'),
    },
    usage: {
      get: () => request<Usage>('GET', '/usage/me'),
    },
    ai: {
      profileCoach: async (input) => mapProfileCoach(await request<ProfileCoachOut>('POST', '/ai/profile-coach', { body: input, idempotent: true })),
      conversationCoach: async (input) =>
        mapConversationCoach(await request<ConversationCoachOut>('POST', '/ai/conversation-coach', { body: input, idempotent: true })),
      datePlanner: async (input) => mapDatePlanner(await request<DatePlannerOut>('POST', '/ai/date-planner', { body: input, idempotent: true })),
    },
    safety: {
      report: async (input) => {
        await request('POST', '/reports', { body: input });
      },
      block: async (targetId) => {
        await request('POST', '/blocks', { body: { targetId } });
      },
    },
  };
}
