import * as SecureStore from 'expo-secure-store';

import { loadSession } from '../session-storage';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const getItem = SecureStore.getItemAsync as jest.Mock;

describe('loadSession', () => {
  afterEach(() => jest.useRealTimers());

  it('gives up after the timeout so the splash screen cannot hang', async () => {
    jest.useFakeTimers();
    getItem.mockReturnValue(new Promise(() => {}));
    const result = loadSession(4000);
    jest.advanceTimersByTime(4000);
    await expect(result).resolves.toBeNull();
  });

  it('treats unreadable or malformed data as signed out', async () => {
    getItem.mockRejectedValueOnce(new Error('keychain locked'));
    await expect(loadSession()).resolves.toBeNull();
    getItem.mockResolvedValueOnce('{"not":"a session"}');
    await expect(loadSession()).resolves.toBeNull();
  });

  it('returns a stored session', async () => {
    const session = { accessToken: 'a', refreshToken: 'r', userId: 'u', expiresAt: 1, provider: 'demo', isDemo: true };
    getItem.mockResolvedValueOnce(JSON.stringify(session));
    await expect(loadSession()).resolves.toEqual(session);
  });
});
