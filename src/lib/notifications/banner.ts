import type { IDynamicNotification } from '@/components/ui/dynamic-notifications';

// Shows the Dynamic Island banner from code that isn't a component (notification
// listeners, the swipe deck's match flow). The host in the root layout registers the
// trigger; on web the host registers a simple fallback banner instead.
// Pattern from havenly/src/lib/notifications/banner.ts.

export type BannerNotification = IDynamicNotification;

let triggerImpl: ((notification: BannerNotification) => void) | null = null;

export function setBannerTrigger(trigger: ((notification: BannerNotification) => void) | null) {
  triggerImpl = trigger;
}

export function showBanner(notification: BannerNotification) {
  if (triggerImpl) triggerImpl(notification);
  else if (__DEV__) console.info('[banner]', notification.title, notification.message ?? '');
}
