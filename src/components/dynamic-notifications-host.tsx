import { useEffect, type ReactNode } from 'react';

import { DynamicNotifications, useDynamicNotifications } from '@/components/ui/dynamic-notifications';
import { setBannerTrigger } from '@/lib/notifications/banner';
import { listenForForegroundNotifications } from '@/lib/notifications/notifications';
import { colors } from '@/theme';

/** Hands the mounted banner's trigger to `showBanner` (src/lib/notifications/banner.ts). */
function BannerBridge() {
  const { trigger } = useDynamicNotifications();
  useEffect(() => {
    setBannerTrigger(trigger);
    return () => setBannerTrigger(null);
  }, [trigger]);
  useEffect(() => listenForForegroundNotifications(), []);
  return null;
}

/** The Dynamic Island banner (ported from havenly / oq-agile-athletes) over the whole app. */
export function DynamicNotificationsHost({ children }: { children: ReactNode }) {
  return (
    <DynamicNotifications accent={colors.onPrimary}>
      <BannerBridge />
      {children}
    </DynamicNotifications>
  );
}
