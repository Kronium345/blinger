import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { RefreshCcw, SwitchCamera, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { colors, iconSize, radius, spacing, touchTarget } from '@/theme';

import { COMMUNITY_NOTE } from './photo-manager';
import { usePhotoActions } from './use-photo-actions';

type Shot = { uri: string; width: number; height: number };

/**
 * In-app camera for profile photos (modal `profile/camera`). Asks for the camera only here; no
 * microphone. A taken photo is previewed, then prepared (JPEG, 2048 px) and uploaded.
 */
export function CameraScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('front');
  const [ready, setReady] = useState(false);
  const [shot, setShot] = useState<Shot | null>(null);
  const [capturing, setCapturing] = useState(false);
  const camera = useRef<CameraView>(null);
  const { uploadAsync, uploading, error, canAdd } = usePhotoActions();

  if (!permission) {
    return (
      <Screen edges={['top', 'bottom']} style={styles.center}>
        <ActivityIndicator color={colors.primary} accessibilityLabel="Checking camera access" />
      </Screen>
    );
  }

  if (!permission.granted) {
    return (
      <Screen edges={['top', 'bottom']} style={styles.center}>
        <AppText variant="title" align="center">
          Use your camera
        </AppText>
        <AppText align="center" color="textMuted">
          Blinger uses the camera only so you can take profile photos. Nothing is recorded until you press the shutter.
        </AppText>
        {permission.canAskAgain ? (
          <Button label="Allow camera" onPress={() => void requestPermission()} />
        ) : (
          <>
            <AppText align="center" color="textMuted">
              Camera access is off for Blinger. You can turn it on in Settings, or choose a photo from your library instead.
            </AppText>
            <Button label="Open settings" onPress={() => void Linking.openSettings()} />
          </>
        )}
        <Button label="Not now" variant="ghost" onPress={() => router.back()} />
      </Screen>
    );
  }

  async function capture() {
    if (!camera.current || capturing) return;
    setCapturing(true);
    try {
      // exif off: nothing about the device or place is read into the app.
      const picture = await camera.current.takePictureAsync({ quality: 0.9, exif: false, skipProcessing: false });
      setShot({ uri: picture.uri, width: picture.width, height: picture.height });
    } finally {
      setCapturing(false);
    }
  }

  async function use() {
    if (!shot) return;
    try {
      await uploadAsync(shot);
      router.back();
    } catch {
      // The hook shows and announces the error.
    }
  }

  if (shot) {
    return (
      <View style={styles.dark}>
        <Image
          source={{ uri: shot.uri }}
          style={styles.flex}
          contentFit="contain"
          accessible
          accessibilityLabel="The photo you just took"
        />
        <SafeAreaView edges={['bottom']} style={styles.previewBar}>
          {error ? (
            <AppText variant="caption" color="textInverse" accessibilityRole="alert">
              {error}
            </AppText>
          ) : (
            <AppText variant="caption" color="textInverse">
              {COMMUNITY_NOTE}
            </AppText>
          )}
          <View style={styles.row}>
            <Button label="Retake" variant="inverse" size="md" onPress={() => setShot(null)} disabled={uploading} style={styles.flex} />
            <Button
              label="Use photo"
              size="md"
              onPress={() => void use()}
              loading={uploading}
              disabled={uploading || !canAdd}
              style={styles.flex}
            />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.dark}>
      <CameraView
        ref={camera}
        style={styles.flex}
        facing={facing}
        mode="picture"
        mirror={facing === 'front'}
        onCameraReady={() => setReady(true)}
        accessibilityLabel={`Camera preview, ${facing === 'front' ? 'front' : 'back'} camera`}
      />
      <SafeAreaView edges={['top']} style={styles.topBar} pointerEvents="box-none">
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Close camera"
          style={styles.iconButton}
          hitSlop={8}
        >
          <X size={iconSize.lg} color={colors.textInverse} />
        </Pressable>
      </SafeAreaView>
      <SafeAreaView edges={['bottom']} style={styles.controls}>
        <View style={styles.iconButton} />
        <Pressable
          onPress={() => void capture()}
          disabled={!ready || capturing}
          accessibilityRole="button"
          accessibilityLabel="Take photo"
          accessibilityState={{ disabled: !ready || capturing, busy: capturing }}
          style={({ pressed }) => [styles.shutter, pressed && styles.pressed]}
        >
          <View style={styles.shutterInner} />
        </Pressable>
        <Pressable
          onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}
          accessibilityRole="button"
          accessibilityLabel={facing === 'front' ? 'Switch to back camera' : 'Switch to front camera'}
          style={styles.iconButton}
        >
          {facing === 'front' ? (
            <SwitchCamera size={iconSize.lg} color={colors.textInverse} />
          ) : (
            <RefreshCcw size={iconSize.lg} color={colors.textInverse} />
          )}
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

const SHUTTER = touchTarget * 1.6;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', gap: spacing.md },
  dark: { flex: 1, backgroundColor: colors.surfaceInverse },
  row: { flexDirection: 'row', gap: spacing.sm },
  topBar: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: spacing.md },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  previewBar: { gap: spacing.md, padding: spacing.md },
  iconButton: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.scrim,
  },
  shutter: {
    width: SHUTTER,
    height: SHUTTER,
    borderRadius: radius.pill,
    borderWidth: 4,
    borderColor: colors.textInverse,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: SHUTTER - 16, height: SHUTTER - 16, borderRadius: radius.pill, backgroundColor: colors.textInverse },
  pressed: { opacity: 0.7 },
});
