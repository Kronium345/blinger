import { AccessibilityInfo } from 'react-native';
import Toast from 'react-native-toast-message';

export type ToastKind = 'success' | 'error' | 'info';

/** How long a toast stays: errors a little longer, so they can be read. */
export function toastDuration(kind: ToastKind, message?: string): number {
  const base = kind === 'error' ? 5000 : 3500;
  return message && message.length > 80 ? base + 1500 : base;
}

/**
 * A short result message for forms (sign-in, sign-up, password). Matches and app events use
 * `showBanner` instead. Also announced to screen readers; field errors stay inline too.
 */
export function showToast({ type, title, message }: { type: ToastKind; title: string; message?: string }) {
  Toast.show({ type, text1: title, text2: message, position: 'top', visibilityTime: toastDuration(type, message) });
  AccessibilityInfo.announceForAccessibility(message ? `${title}. ${message}` : title);
}
