import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';

import { AppText } from '@/components/ui/text';
import { setBannerTrigger, type BannerNotification } from '@/lib/notifications/banner';
import { colors, elevation, radius, spacing } from '@/theme';

const DURATION_MS = 3500;

/** Web has no Skia goo banner; this is a plain top banner with the same `showBanner` API. */
export function DynamicNotificationsHost({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<BannerNotification | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setBannerTrigger((notification) => {
      if (timer.current) clearTimeout(timer.current);
      setCurrent(notification);
      timer.current = setTimeout(() => setCurrent(null), notification.duration ?? DURATION_MS);
    });
    return () => {
      setBannerTrigger(null);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <View style={styles.root}>
      {children}
      {current ? (
        <Animated.View entering={FadeInUp} exiting={FadeOutUp} style={styles.banner} accessibilityRole="alert" aria-live="polite">
          <AppText variant="bodyStrong" color="textInverse">
            {current.title}
          </AppText>
          {current.message ? (
            <AppText variant="caption" color="textInverse">
              {current.message}
            </AppText>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  banner: {
    position: 'absolute',
    top: spacing.lg,
    alignSelf: 'center',
    minWidth: 280,
    maxWidth: 420,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceInverse,
    ...elevation.raised,
  },
});
