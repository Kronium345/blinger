import type { BlingerApi } from '../blinger-api';
import { ApiError, type AuthSession } from '../types';

type HttpOptions = {
  /** api-blinger origin, e.g. https://api.example.com (the client adds /api/v1). */
  baseUrl: string;
  /** Returns the current access token, or null when signed out. */
  getAccessToken: () => string | null;
};

type ErrorBody = { error?: { message?: string; code?: string; requestId?: string } };

/** Random key for retry-safe mutations (likes, AI). Not a secret, so Math.random is fine. */
export function idempotencyKey() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * api-blinger client. Base path `/api/v1`; success bodies are `{ data, meta? }`, errors are
 * `{ error: { code, message, requestId } }` (codes UPPER_SNAKE). No secrets live here.
 */
export function createHttpApi({ baseUrl, getAccessToken }: HttpOptions): BlingerApi {
  const root = `${baseUrl.replace(/\/+$/, '').replace(/\/api\/v1$/, '')}/api/v1`;

  async function request<T>(
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    { body, auth = true, idempotent = false }: { body?: unknown; auth?: boolean; idempotent?: boolean } = {},
  ): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (idempotent) headers['Idempotency-Key'] = idempotencyKey();
    const token = auth ? getAccessToken() : null;
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await fetch(`${root}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError('Can’t reach Blinger right now. Check your connection and try again.', 0, 'NETWORK');
    }

    if (response.status === 204) return undefined as T;
    const payload = (await response.json().catch(() => null)) as ({ data?: T } & ErrorBody) | null;
    if (!response.ok) {
      throw new ApiError(payload?.error?.message ?? 'Something went wrong.', response.status, payload?.error?.code);
    }
    return payload?.data as T;
  }

  return {
    auth: {
      signInWithProvider: (provider, idToken) =>
        request<AuthSession>('POST', `/auth/${provider}`, { body: { idToken }, auth: false }),
      startDemoSession: () => Promise.reject(new ApiError('Demo mode uses the mock API.', 400, 'DEMO_UNAVAILABLE')),
      refresh: (refreshToken) => request<AuthSession>('POST', '/auth/refresh', { body: { refreshToken }, auth: false }),
      signOut: () => request<void>('POST', '/auth/logout'),
    },
    users: {
      me: () => request('GET', '/users/me'),
      deleteMe: ({ providerToken } = {}) => request<void>('DELETE', '/users/me', { body: { providerToken } }),
    },
    me: {
      getProfile: () => request('GET', '/profiles/me'),
    },
    discovery: {
      getCandidates: ({ cursor, limit }) => {
        const query = new URLSearchParams();
        if (cursor) query.set('cursor', cursor);
        if (limit) query.set('limit', String(limit));
        const qs = query.toString();
        return request('GET', `/discovery${qs ? `?${qs}` : ''}`);
      },
    },
    likes: {
      decide: (targetId, action) => request('POST', '/likes', { body: { targetId, action }, idempotent: true }),
      received: () => request('GET', '/likes/received'),
      undo: () => request('POST', '/likes/undo', { idempotent: true }),
    },
    subscriptions: {
      get: () => request('GET', '/subscriptions/me'),
      sync: () => request('POST', '/subscriptions/sync', { idempotent: true }),
    },
    usage: {
      get: () => request('GET', '/usage/me'),
    },
    ai: {
      profileCoach: (input) => request('POST', '/ai/profile-coach', { body: input, idempotent: true }),
      conversationCoach: (input) => request('POST', '/ai/conversation-coach', { body: input, idempotent: true }),
      datePlanner: (input) => request('POST', '/ai/date-planner', { body: input, idempotent: true }),
    },
    safety: {
      report: (input) => request('POST', '/reports', { body: input }),
      block: (targetId) => request('POST', '/blocks', { body: { targetId } }),
    },
  };
}
