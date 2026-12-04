import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/theme';

/** Height of the floating iOS tab bar above the home-indicator inset (measured on iOS 26). */
const IOS_FLOATING_TAB_BAR = 64;

/**
 * Bottom padding for content inside a tab, so the last button sits clear of the tab bar.
 * iOS: the native tab bar floats over the screen, so clear it plus a comfortable gap. Pair with
 * `contentInsetAdjustmentBehavior="never"` on the scroll view so iOS doesn't add its own inset too.
 * Android and web: the tab bar sits below the content, so only breathing room is needed.
 */
export function useTabBarClearance() {
  const { bottom } = useSafeAreaInsets();
  return Platform.OS === 'ios' ? bottom + IOS_FLOATING_TAB_BAR + spacing.xl : spacing.xxl;
}
