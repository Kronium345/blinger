import { createHttpApi, type ServerSession } from '@/api/http/http-api';
import { createMockApi, MOCK_EMAIL_CODE } from '@/api/mock/mock-api';
import { ApiError } from '@/api/types';

import { cleanCode, emailSignInError, isCompleteCode, looksLikeEmail } from '../email-sign-in';

const server: ServerSession = {
  accessToken: 'a',
  accessTokenExpiresAt: '2026-12-05T10:15:00.000Z',
  refreshToken: 'r',
  refreshTokenExpiresAt: '2027-01-04T10:00:00.000Z',
  tokenType: 'Bearer',
  userId: 'user-1',
};

describe('email sign-in helpers', () => {
  it('checks addresses lightly and keeps codes to 6 digits', () => {
    expect(looksLikeEmail(' ada@example.com ')).toBe(true);
    expect(looksLikeEmail('ada@example')).toBe(false);
    expect(looksLikeEmail('ada example.com')).toBe(false);
    expect(cleanCode('123 456 7')).toBe('123456');
    expect(isCompleteCode('12345')).toBe(false);
    expect(isCompleteCode('123456')).toBe(true);
  });

  it('explains each server error in plain words', () => {
    expect(emailSignInError(new ApiError('x', 400, 'INVALID_CODE'))).toMatch(/wrong or has expired/);
    expect(emailSignInError(new ApiError('x', 429, 'CODE_ATTEMPTS'))).toMatch(/new code/);
    expect(emailSignInError(new Error('boom'))).toMatch(/Something went wrong/);
  });
});

describe('email sign-in contract', () => {
  it('posts to /auth/email/start and /auth/email/verify without a bearer token and keeps the address', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const responses = [
      new Response(JSON.stringify({ data: { sent: true } }), { status: 202, headers: { 'Content-Type': 'application/json' } }),
      new Response(JSON.stringify({ data: server }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    ];
    const api = createHttpApi({
      baseUrl: 'http://localhost:5000',
      fetchImpl: (async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return responses.shift()!;
      }) as unknown as typeof fetch,
      session: { accessToken: () => 'old', refreshToken: () => null, emit: () => {} },
    });
    await api.auth.startEmail(' Ada@Example.com ');
    const session = await api.auth.verifyEmail('Ada@Example.com', '123456');
    expect(calls[0].url).toBe('http://localhost:5000/api/v1/auth/email/start');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ email: 'Ada@Example.com' });
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBeUndefined();
    expect(calls[1].url).toBe('http://localhost:5000/api/v1/auth/email/verify');
    expect(session).toMatchObject({ provider: 'email', email: 'ada@example.com', userId: 'user-1', isDemo: false });
  });

  it('the mock accepts only the preview code', async () => {
    const api = createMockApi({ latencyMs: 0 });
    await api.auth.startEmail('ada@example.com');
    await expect(api.auth.verifyEmail('ada@example.com', '000000')).rejects.toMatchObject({ code: 'INVALID_CODE' });
    const session = await api.auth.verifyEmail('Ada@example.com', MOCK_EMAIL_CODE);
    expect(session).toMatchObject({ provider: 'email', email: 'ada@example.com' });
    // The same address signs in to the same account.
    expect((await api.auth.verifyEmail('ada@example.com', MOCK_EMAIL_CODE)).userId).toBe(session.userId);
  });
});
