import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { FileText } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/lib/app-info';
import { spacing } from '@/theme';

const DOCS = {
  terms: { title: 'Terms of Use', url: TERMS_URL },
  privacy: { title: 'Privacy Policy', url: PRIVACY_POLICY_URL },
} as const;

/**
 * Opens the published Terms or Privacy Policy in the in-app browser. Until the documents are
 * published (no URL in src/lib/app-info.ts) it says so plainly rather
 * than showing placeholder legal text.
 */
export function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: keyof typeof DOCS }>();
  const entry = DOCS[doc] ?? DOCS.terms;

  useEffect(() => {
    if (!entry.url) return;
    WebBrowser.openBrowserAsync(entry.url)
      .catch(() => {})
      .finally(() => (router.canGoBack() ? router.back() : null));
  }, [entry.url]);

  return (
    <Screen>
      <View style={styles.body}>
        <EmptyState
          icon={FileText}
          title={entry.url ? `Opening ${entry.title}…` : `${entry.title}: draft, not yet published`}
          message={
            entry.url
              ? 'It opens in your browser.'
              : 'This preview build has no published document yet. It will be linked here before Blinger launches.'
          }
          action={<Button label="Close" variant="outline" onPress={() => router.back()} />}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { flex: 1, paddingVertical: spacing.xl } });
