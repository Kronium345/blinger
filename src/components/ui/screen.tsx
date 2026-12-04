import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, spacing, type ColorToken } from '@/theme';

type ScreenProps = {
  children: ReactNode;
  background?: ColorToken;
  /** Safe-area edges to pad. Tab screens skip the bottom (the tab bar handles it). */
  edges?: Edge[];
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Screen({ children, background = 'background', edges = ['top'], padded = true, style }: ScreenProps) {
  return (
    <View style={[styles.root, { backgroundColor: colors[background] }]}>
      <SafeAreaView edges={edges} style={[styles.safe, padded && styles.padded, style]}>
        {children}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  padded: { paddingHorizontal: spacing.screen },
});
