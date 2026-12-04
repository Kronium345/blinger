import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { BlingerLogo } from './blinger-logo';
import { BlingerWordmark } from './blinger-wordmark';

type BlingerBrandHeaderProps = {
  /** `dark` sits on espresso (welcome hero); `light` sits on cream or white (in-app headers). */
  tone?: 'light' | 'dark';
  size?: 'md' | 'lg';
};

const SIZES = {
  md: { logo: 32, wordmark: 24 },
  lg: { logo: 52, wordmark: 38 },
} as const;

/** Logo + wordmark lockup. Screen readers announce it once, as the "Blinger" heading. */
export function BlingerBrandHeader({ tone = 'light', size = 'md' }: BlingerBrandHeaderProps) {
  const { logo, wordmark } = SIZES[size];
  return (
    <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel="Blinger">
      {/* On light surfaces the logo sits in its espresso tile, so the sand half keeps its contrast. */}
      <BlingerLogo size={logo} tile={tone === 'light'} />
      <BlingerWordmark height={wordmark} color={tone === 'dark' ? 'textInverse' : 'text'} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
