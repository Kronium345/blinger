import { router } from 'expo-router';
import { lazy, Suspense } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { colors, spacing } from '@/theme';

function CameraUnavailable() {
  return (
    <Screen edges={['top', 'bottom']} style={styles.center}>
      <AppText variant="title" align="center">
        Camera unavailable
      </AppText>
      <AppText align="center" color="textMuted">
        Update Blinger to the latest version to take photos in the app.
      </AppText>
      <Button label="Close" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}

// Loaded on open, so an app build made before expo-camera was added still starts.
const CameraScreen = lazy(() =>
  import('./camera-screen').then(
    (m) => ({ default: m.CameraScreen }),
    () => ({ default: CameraUnavailable }),
  ),
);

/** Route `profile/camera`. */
export function CameraRoute() {
  return (
    <Suspense fallback={<ActivityIndicator style={styles.flex} color={colors.primary} accessibilityLabel="Opening the camera" />}>
      <CameraScreen />
    </Suspense>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', gap: spacing.lg },
});
