import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { HeartHandshake } from 'lucide-react-native';
import { Platform } from 'react-native';

import { palette } from '@/theme';

import { showBanner } from './banner';

// expo-notifications setup, adapted from havenly (src/lib/notifications/reminders.ts),
// which followed oq-agile-athletes. Phase 1 is local-only: no push token is requested
// or sent anywhere. Push (via api-blinger + Expo push service) comes with matches/chat.
//
// Privacy rule (AGENTS.md): notification text is generic. Never put names, photos,
// message bodies or any sensitive attribute in a notification payload.

const supported = Platform.OS !== 'web';
export const MATCH_CHANNEL_ID = 'matches';
const KIND = 'blinger-match';

if (supported) {
  Notifications.setNotificationHandler({
    // In the foreground the Dynamic Island banner takes over; the notification still lands in the list.
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/** Shows notifications that arrive while the app is open as the Dynamic Island banner. */
export function listenForForegroundNotifications() {
  if (!supported) return () => {};
  const subscription = Notifications.addNotificationReceivedListener((notification) => {
    const { title, body } = notification.request.content;
    showBanner({ title: title ?? 'Blinger', message: body ?? undefined, icon: HeartHandshake });
  });
  return () => subscription.remove();
}

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function notificationPermission(): Promise<PermissionState> {
  if (!supported) return 'unsupported';
  const { status } = await Notifications.getPermissionsAsync();
  return status;
}

/**
 * Opt-in only: call from an explicit user action (e.g. a settings toggle), never on launch.
 * Returns whether notifications can be shown.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(MATCH_CHANNEL_ID, {
      name: 'Matches',
      importance: AndroidImportance.DEFAULT,
      lightColor: palette.copper,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return true;
  if (!current.canAskAgain) return false;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/** Generic, payload-free local match notification (only if already permitted). */
export async function notifyNewMatchLocally() {
  if (!supported || (await notificationPermission()) !== 'granted') return;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'You have a new match', body: 'Open Blinger to say hello.', data: { kind: KIND } },
    trigger: null,
  });
}
