import { DEV_API_URL, PROD_API_URL, resolveApiUrlFrom, type UrlContext } from '../server-url';

const base: UrlContext = { envUrl: undefined, isDev: true, platform: 'ios', isDevice: false, hostUri: '192.168.1.20:8081' };

describe('resolveApiUrlFrom', () => {
  it('uses localhost in development and Render in release builds by default', () => {
    expect(resolveApiUrlFrom(base)).toBe(DEV_API_URL);
    expect(resolveApiUrlFrom({ ...base, isDev: false })).toBe(PROD_API_URL);
  });

  it('prefers EXPO_PUBLIC_API_URL and trims trailing slashes', () => {
    expect(resolveApiUrlFrom({ ...base, isDev: false, envUrl: 'https://staging.example.test/' })).toBe('https://staging.example.test');
  });

  it('rewrites localhost to 10.0.2.2 on the Android emulator', () => {
    expect(resolveApiUrlFrom({ ...base, platform: 'android', envUrl: 'http://localhost:5000' })).toBe('http://10.0.2.2:5000');
    expect(resolveApiUrlFrom({ ...base, platform: 'android', envUrl: 'http://127.0.0.1:5000' })).toBe('http://10.0.2.2:5000');
  });

  it('rewrites localhost to the Metro LAN host on a physical device', () => {
    expect(resolveApiUrlFrom({ ...base, platform: 'android', isDevice: true })).toBe('http://192.168.1.20:5000');
    expect(resolveApiUrlFrom({ ...base, isDevice: true })).toBe('http://192.168.1.20:5000');
  });

  it('leaves localhost alone on the iOS simulator and the web, and never rewrites release URLs', () => {
    expect(resolveApiUrlFrom(base)).toBe('http://localhost:5000');
    expect(resolveApiUrlFrom({ ...base, platform: 'web', isDevice: true })).toBe('http://localhost:5000');
    expect(resolveApiUrlFrom({ ...base, isDev: false, isDevice: true, envUrl: 'http://localhost:5000' })).toBe('http://localhost:5000');
    expect(resolveApiUrlFrom({ ...base, platform: 'android', envUrl: PROD_API_URL })).toBe(PROD_API_URL);
  });

  it('does not rewrite hosts that merely start with "localhost"', () => {
    expect(resolveApiUrlFrom({ ...base, platform: 'android', envUrl: 'http://localhost.example.test' })).toBe('http://localhost.example.test');
  });
});
