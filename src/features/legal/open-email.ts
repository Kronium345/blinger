import { Linking } from 'react-native';

import { showBanner } from '@/lib/notifications/banner';
import { SUPPORT_EMAIL, supportMailto } from '@/lib/app-info';

/** Opens the mail app; if there isn't one, shows the address instead. */
export async function openSupportEmail(subject: string) {
  try {
    await Linking.openURL(supportMailto(subject));
  } catch {
    showBanner({ title: 'Email us at', message: SUPPORT_EMAIL });
  }
}
