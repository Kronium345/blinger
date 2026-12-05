import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { spacing } from '@/theme';

/** The frame for the email account screens: back, a title, an intro and scrollable content. */
export function AuthScreen({
  title,
  intro,
  children,
  onBack,
  busy,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
  /** Defaults to leaving the screen. */
  onBack?: () => void;
  busy?: boolean;
}) {
  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Button
            label="Back"
            variant="ghost"
            size="md"
            icon={ArrowLeft}
            style={styles.back}
            disabled={busy}
            onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/welcome')))}
          />
          <AppText variant="title">{title}</AppText>
          {intro ? <AppText>{intro}</AppText> : null}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: spacing.lg, paddingVertical: spacing.lg },
  back: { alignSelf: 'flex-start' },
});
