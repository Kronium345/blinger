import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

/** Render deployment, used by release builds when no URL is configured. */
export const PROD_API_URL = 'https://api-blinger.onrender.com';
/** `npm run dev` in api-blinger listens on 5000. */
export const DEV_API_URL = 'http://localhost:5000';

export type UrlContext = {
  envUrl: string | undefined;
  isDev: boolean;
  platform: string;
  /** False on emulators/simulators. */
  isDevice: boolean;
  /** Metro's host, e.g. "192.168.1.20:8081", from expoConfig.hostUri. */
  hostUri: string | undefined;
};

const LOCAL_HOST = /^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/i;

/**
 * Picks the api-blinger origin (same approach as oq-agile-athletes):
 * - EXPO_PUBLIC_API_URL wins (`.env.development` → localhost, `.env.production` → Render);
 * - otherwise development uses localhost and release builds use Render;
 * - in development only, "localhost" is rewritten so devices can reach your computer: the Android
 *   emulator uses 10.0.2.2, a phone uses the LAN address Metro is served from. iOS simulators and the
 *   web can use localhost as-is.
 */
export function resolveApiUrlFrom(ctx: UrlContext): string {
  const url = (ctx.envUrl?.trim() || (ctx.isDev ? DEV_API_URL : PROD_API_URL)).replace(/\/+$/, '');
  if (!ctx.isDev || !LOCAL_HOST.test(url) || ctx.platform === 'web') return url;
  if (ctx.platform === 'android' && !ctx.isDevice) return url.replace(LOCAL_HOST, '$110.0.2.2');
  if (ctx.isDevice) {
    const lanHost = ctx.hostUri?.split(':')[0];
    if (lanHost && lanHost !== 'localhost' && lanHost !== '127.0.0.1') return url.replace(LOCAL_HOST, `$1${lanHost}`);
  }
  return url;
}

export function resolveApiUrl(): string {
  const url = resolveApiUrlFrom({
    envUrl: process.env.EXPO_PUBLIC_API_URL,
    isDev: __DEV__,
    platform: Platform.OS,
    isDevice: Device.isDevice,
    hostUri: Constants.expoConfig?.hostUri,
  });
  if (__DEV__) console.log(`[api] using ${url}`);
  return url;
}
