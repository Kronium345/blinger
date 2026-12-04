import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors, palette } from '@/theme';

import { BlingerLogo } from './blinger-logo';

/**
 * The logo's on-screen size in the native splash. app.json draws splash-icon.png at
 * imageWidth 200 dp, and the mark fills 737 of its 1024 px (scripts/generate-brand-assets.mjs).
 */
export const SPLASH_LOGO_SIZE = Math.round((200 * 737) / 1024);

type BrandedLoadingScreenProps = {
  /** Show a spinner under the logo, for waits the user can notice (not the first-launch handoff). */
  showSpinner?: boolean;
};

/**
 * Full-screen espresso view with the centred logo, matching the native splash pixel for pixel,
 * so the handoff from the native splash to React shows no flash and no jump.
 */
export function BrandedLoadingScreen({ showSpinner }: BrandedLoadingScreenProps) {
  return (
    <View style={styles.root} accessible accessibilityRole="progressbar" accessibilityLabel="Loading Blinger">
      <BlingerLogo size={SPLASH_LOGO_SIZE} />
      {showSpinner ? <ActivityIndicator color={colors.textInverse} style={styles.spinner} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.ink },
  // Absolutely placed, so the logo stays exactly where the native splash put it.
  spinner: { position: 'absolute', bottom: '22%' },
});

