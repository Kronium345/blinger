import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlingerLogo } from '@/components/brand/blinger-logo';
import { AppText } from '@/components/ui/text';
import { colors, iconSize, radius, spacing, touchTarget } from '@/theme';

export type LegalSection = { title: string; paragraphs: string[] };

/**
 * A public text page (support, privacy, account deletion). Works signed in, signed out and as a
 * plain web page, so the stores can link to it. Readable line length in a desktop browser.
 */
export function LegalPage({
  title,
  intro,
  sections,
  children,
}: {
  title: string;
  intro?: string;
  sections: LegalSection[];
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.xxl }]}
      >
        <View style={styles.top}>
          <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} style={styles.back}>
            <ChevronLeft size={iconSize.lg} color={colors.text} />
          </Pressable>
          <BlingerLogo size={36} tile />
        </View>
        <AppText variant="title">{title}</AppText>
        {intro ? <AppText variant="body">{intro}</AppText> : null}
        {children}
        <View style={styles.sections}>
          {sections.map((section) => (
            <View key={section.title} style={styles.section}>
              <AppText variant="heading">{section.title}</AppText>
              {section.paragraphs.map((p) => (
                <AppText key={p} variant="body">
                  {p}
                </AppText>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: spacing.screen, gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  back: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sections: { gap: spacing.xl, marginTop: spacing.md },
  section: { gap: spacing.sm },
});
