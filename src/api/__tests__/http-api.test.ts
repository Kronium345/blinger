import { createHttpApi, mapDatePlanner, mapProfileCoach, type ServerSession } from '../http/http-api';
import type { SessionEvent } from '../session-bridge';
import { ApiError, quotaDetails } from '../types';

const server = (overrides: Partial<ServerSession> = {}): ServerSession => ({
  accessToken: 'access-2',
  accessTokenExpiresAt: '2026-12-04T10:15:00.000Z',
  refreshToken: 'refresh-2',
  refreshTokenExpiresAt: '2027-01-03T10:00:00.000Z',
  tokenType: 'Bearer',
  userId: 'user-1',
  ...overrides,
});

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

function setup(responses: Response[]) {
  const tokens = { access: 'access-1' as string | null, refresh: 'refresh-1' as string | null };
  const events: SessionEvent[] = [];
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl = jest.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = responses.shift();
    if (!next) throw new Error('no more responses');
    return next;
  }) as unknown as typeof fetch;
  const api = createHttpApi({
    baseUrl: 'http://localhost:5000/',
    fetchImpl,
    currentProvider: () => 'apple',
    session: {
      accessToken: () => tokens.access,
      refreshToken: () => tokens.refresh,
      emit: (event) => {
        events.push(event);
        if (event.type === 'refreshed') {
          tokens.access = event.session.accessToken;
          tokens.refresh = event.session.refreshToken;
        } else {
          tokens.access = tokens.refresh = null;
        }
      },
    },
  });
  const header = (i: number, name: string) => (calls[i]?.init.headers as Record<string, string>)[name];
  return { api, events, calls, header };
}

const unauthenticated = () => json(401, { error: { code: 'UNAUTHENTICATED', message: 'expired', requestId: 'r' } });

describe('HTTP client', () => {
  it('maps the server session to the app session', async () => {
    const { api, calls } = setup([json(200, { data: server() })]);
    await expect(api.auth.signInWithProvider('google', 'id-token')).resolves.toEqual({
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
      expiresAt: '2026-12-04T10:15:00.000Z',
      userId: 'user-1',
      provider: 'google',
      isDemo: false,
    });
    expect(calls[0].url).toBe('http://localhost:5000/api/v1/auth/google');
  });

  it('refreshes once on 401 and retries with the new token and the same Idempotency-Key', async () => {
    const { api, events, header } = setup([unauthenticated(), json(200, { data: server() }), json(200, { data: { matched: false, matchId: null } })]);
    await expect(api.likes.decide('p1', 'like')).resolves.toEqual({ matched: false, matchId: null });
    expect(events).toEqual([{ type: 'refreshed', session: expect.objectContaining({ accessToken: 'access-2', provider: 'apple' }) }]);
    expect(header(0, 'Authorization')).toBe('Bearer access-1');
    expect(header(2, 'Authorization')).toBe('Bearer access-2');
    expect(header(2, 'Idempotency-Key')).toBe(header(0, 'Idempotency-Key'));
  });

  it('shares one refresh between concurrent requests', async () => {
    const { api, calls } = setup([
      unauthenticated(),
      unauthenticated(),
      json(200, { data: server() }),
      json(200, { data: { count: 0, profiles: null } }),
      json(200, { data: { count: 0, profiles: null } }),
    ]);
    await Promise.all([api.likes.received(), api.likes.received()]);
    expect(calls.filter((c) => c.url.endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it('signs out locally when the server ends the session', async () => {
    const { api, events } = setup([unauthenticated(), json(401, { error: { code: 'UNAUTHENTICATED', message: 'ended' } })]);
    await expect(api.users.me()).rejects.toMatchObject({ status: 401 });
    expect(events).toEqual([{ type: 'expired' }]);
  });

  it('does not refresh for REAUTH_REQUIRED (that needs a real sign-in)', async () => {
    const { api, calls } = setup([json(401, { error: { code: 'REAUTH_REQUIRED', message: 'sign in again' } })]);
    await expect(api.users.deleteMe()).rejects.toMatchObject({ code: 'REAUTH_REQUIRED' });
    expect(calls).toHaveLength(1);
  });

  it('carries error details and Retry-After', async () => {
    const details = { feature: 'likes', window: 'daily', limit: 25, resetAt: '2026-12-05T00:00:00.000Z' };
    const { api } = setup([json(429, { error: { code: 'QUOTA_EXCEEDED', message: 'limit', details } }, { 'Retry-After': '3600' })]);
    const error = await api.likes.decide('p1', 'like').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).retryAfter).toBe(3600);
    expect(quotaDetails(error)).toEqual(details);
  });

  it('sends the refresh token on logout and nothing else', async () => {
    const { api, calls } = setup([json(204, null)]);
    await api.auth.signOut('refresh-1');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ refreshToken: 'refresh-1' });
  });

  it('maps Spark Coach outputs to suggestions', () => {
    expect(mapProfileCoach({ options: [{ text: 'Bio', explanation: 'Why' }] }).suggestions).toEqual([{ id: 'p0', text: 'Bio', note: 'Why' }]);
    expect(
      mapDatePlanner({ ideas: [{ title: 'Coffee', description: 'A walk after.', estimatedCostPerPerson: '£5–10' }] }).suggestions[0],
    ).toMatchObject({ text: 'Coffee: A walk after.', estimatedCost: '£5–10' });
  });
});
