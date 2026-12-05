import { createHttpApi, type ServerSession } from '@/api/http/http-api';
import { createMockApi, MOCK_EMAIL_CODE } from '@/api/mock/mock-api';
import { ApiError } from '@/api/types';

import { cleanCode, emailSignInError, isCompleteCode, looksLikeEmail, passwordError } from '../email-sign-in';

const server: ServerSession = {
  accessToken: 'a',
  accessTokenExpiresAt: '2026-12-05T10:15:00.000Z',
  refreshToken: 'r',
  refreshTokenExpiresAt: '2027-01-04T10:00:00.000Z',
  tokenType: 'Bearer',
  userId: 'user-1',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('email account helpers', () => {
  it('checks addresses lightly, keeps codes to 6 digits and passwords to 10–128 characters', () => {
    expect(looksLikeEmail(' ada@example.com ')).toBe(true);
    expect(looksLikeEmail('ada@example')).toBe(false);
    expect(cleanCode('123 456 7')).toBe('123456');
    expect(isCompleteCode('12345')).toBe(false);
    expect(passwordError('123456789')).toMatch(/at least 10/);
    expect(passwordError('          ')).toBeNull(); // spaces count, as on the server
    expect(passwordError('x'.repeat(129))).toMatch(/128/);
  });

  it('explains each server error in plain words', () => {
    expect(emailSignInError(new ApiError('x', 401, 'INVALID_CREDENTIALS'))).toBe('Wrong email or password.');
    expect(emailSignInError(new ApiError('x', 429, 'TOO_MANY_ATTEMPTS'))).toMatch(/15 minutes/);
    expect(emailSignInError(new ApiError('x', 400, 'INVALID_CODE'))).toMatch(/wrong or has expired/);
    expect(emailSignInError(new Error('boom'))).toMatch(/Something went wrong/);
  });
});

describe('email account contract', () => {
  it('calls the right endpoints without a bearer token, never trims the password and keeps the address', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const responses = [json(202, { data: { sent: true } }), json(200, { data: server }), json(200, { data: server })];
    const api = createHttpApi({
      baseUrl: 'http://localhost:5000',
      fetchImpl: (async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return responses.shift()!;
      }) as unknown as typeof fetch,
      session: { accessToken: () => 'old', refreshToken: () => null, emit: () => {} },
    });
    await api.auth.signUp(' Ada@Example.com ', ' a long passphrase ');
    const confirmed = await api.auth.confirmSignUp('Ada@Example.com', '123456');
    await api.auth.signInWithPassword('ada@example.com', 'a long passphrase');
    expect(calls.map((c) => c.url)).toEqual([
      'http://localhost:5000/api/v1/auth/email/signup',
      'http://localhost:5000/api/v1/auth/email/signup/confirm',
      'http://localhost:5000/api/v1/auth/email/signin',
    ]);
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ email: 'Ada@Example.com', password: ' a long passphrase ' });
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBeUndefined();
    expect(confirmed).toMatchObject({ provider: 'email', email: 'ada@example.com', isDemo: false });
  });

  it('the mock follows the same flow: confirm, sign in, wrong password, reset', async () => {
    const api = createMockApi({ latencyMs: 0 });
    await expect(api.auth.signUp('ada@example.com', 'short')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await api.auth.signUp('ada@example.com', 'a long passphrase');
    await expect(api.auth.confirmSignUp('ada@example.com', '000000')).rejects.toMatchObject({ code: 'INVALID_CODE' });
    const created = await api.auth.confirmSignUp('Ada@example.com', MOCK_EMAIL_CODE);
    expect(created).toMatchObject({ provider: 'email', email: 'ada@example.com' });
    await expect(api.auth.signInWithPassword('ada@example.com', 'not the password')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    await expect(api.auth.signInWithPassword('nobody@example.com', 'a long passphrase')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    // Signing up again with a registered address answers the same and changes nothing.
    await api.auth.signUp('ada@example.com', 'another passphrase');
    await expect(api.auth.confirmSignUp('ada@example.com', MOCK_EMAIL_CODE)).rejects.toMatchObject({ code: 'INVALID_CODE' });
    await api.auth.forgotPassword('ada@example.com');
    await api.auth.resetPassword('ada@example.com', MOCK_EMAIL_CODE, 'a brand new passphrase');
    expect((await api.auth.signInWithPassword('ada@example.com', 'a brand new passphrase')).userId).toBe(created.userId);
  });
});
