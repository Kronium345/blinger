import type { BlingerApi } from '../blinger-api';
import { ApiError, type AuthSession } from '../types';

type HttpOptions = {
  baseUrl: string;
  /** Returns the current access token, or null when signed out. */
  getAccessToken: () => string | null;
};

/**
 * api-blinger client (Node.js + Express + MongoDB). Same contract as the mock.
 * Not used until EXPO_PUBLIC_DATA_SOURCE=api; the routes are the planned v1 surface
 * and must be kept in step with the server as it is built. No secrets live here.
 */
export function createHttpApi({ baseUrl, getAccessToken }: HttpOptions): BlingerApi {
  const root = baseUrl.replace(/\/+$/, '');

  async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown, auth = true): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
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
      throw new ApiError('Can’t reach Blinger right now. Check your connection and try again.', 0, 'network');
    }

    if (response.status === 204) return undefined as T;
    const payload = (await response.json().catch(() => null)) as { error?: { message?: string; code?: string } } | null;
    if (!response.ok) {
      throw new ApiError(payload?.error?.message ?? 'Something went wrong.', response.status, payload?.error?.code);
    }
    return payload as T;
  }

  return {
    auth: {
      signInWithProvider: (provider, idToken) => request<AuthSession>('POST', `/v1/auth/${provider}`, { idToken }, false),
      startDemoSession: () => Promise.reject(new ApiError('Demo mode uses the mock API.', 400, 'demo_unavailable')),
      refresh: (refreshToken) => request<AuthSession>('POST', '/v1/auth/refresh', { refreshToken }, false),
      signOut: () => request<void>('POST', '/v1/auth/sign-out'),
    },
    me: {
      getProfile: () => request('GET', '/v1/me/profile'),
    },
    discovery: {
      getCandidates: ({ cursor, limit }) => {
        const query = new URLSearchParams();
        if (cursor) query.set('cursor', cursor);
        if (limit) query.set('limit', String(limit));
        const qs = query.toString();
        return request('GET', `/v1/discovery${qs ? `?${qs}` : ''}`);
      },
    },
    likes: {
      decide: (targetId, decision) => request('POST', '/v1/likes', { targetId, decision }),
    },
    safety: {
      report: (input) => request('POST', '/v1/reports', input),
      block: (targetId) => request('POST', '/v1/blocks', { targetId }),
    },
  };
}
