import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/text';
import { colors, spacing, type ColorToken } from '@/theme';

import { BrandMark } from './brand-mark';

type WordmarkProps = {
  color?: ColorToken;
  size?: 'md' | 'lg';
};

/** Mark + "blinger" set in the system display face. Announced once as "Blinger". */
export function Wordmark({ color = 'text', size = 'md' }: WordmarkProps) {
  const large = size === 'lg';
  return (
    <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel="Blinger">
      <BrandMark size={large ? 44 : 30} heartColor={color === 'text' ? colors.primary : colors[color]} />
      <AppText variant={large ? 'display' : 'title'} color={color} style={styles.word}>
        blinger
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  word: { letterSpacing: -1 },
});
