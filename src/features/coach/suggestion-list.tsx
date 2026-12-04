import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { Copy, Trash2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { AppText } from '@/components/ui/text';
import { showBanner } from '@/lib/notifications/banner';
import { colors, radius, spacing } from '@/theme';

import type { EditableSuggestion } from './use-coach';

type Props = {
  suggestions: EditableSuggestion[];
  demo: boolean;
  error: { message: string; upgrade: boolean } | null;
  onEdit: (id: string, draft: string) => void;
  onDiscard: (id: string) => void;
  /** What copying is for, e.g. "your bio" or "your message". */
  copyTarget: string;
};

/**
 * Labelled, editable suggestions. The member copies what they want and pastes it themselves:
 * nothing is posted, saved to the profile or sent to a match automatically.
 */
export function SuggestionList({ suggestions, demo, error, onEdit, onDiscard, copyTarget }: Props) {
  return (
    <View style={styles.root}>
      {error ? (
        <View style={styles.error} accessibilityRole="alert">
          <AppText variant="body">{error.message}</AppText>
          {error.upgrade ? (
            <Button
              label="See Blinger Plus"
              variant="outline"
              size="md"
              onPress={() => router.push({ pathname: '/paywall', params: { reason: 'coach' } })}
            />
          ) : null}
        </View>
      ) : null}

      {suggestions.map((s, i) => (
        <View key={s.id} style={styles.card}>
          <View style={styles.badge}>
            <AppText variant="overline" color="onSecondary">
              {demo ? 'DEMO SUGGESTION' : 'AI SUGGESTION'}
            </AppText>
          </View>
          <TextField
            label={`Suggestion ${i + 1}`}
            hint="Edit it so it sounds like you."
            value={s.draft}
            onChangeText={(t) => onEdit(s.id, t)}
            multiline
            maxLength={1000}
          />
          {s.note ? (
            <AppText variant="caption" color="textMuted">
              {s.note}
            </AppText>
          ) : null}
          {s.estimatedCost ? (
            <AppText variant="caption" color="textMuted">
              {s.estimatedCost}
            </AppText>
          ) : null}
          <View style={styles.row}>
            <Button
              label="Copy"
              size="md"
              variant="outline"
              icon={Copy}
              style={styles.flex}
              onPress={async () => {
                await Clipboard.setStringAsync(s.draft);
                showBanner({ title: 'Copied', message: `Paste it into ${copyTarget} when you’re happy with it.`, icon: Copy });
              }}
            />
            <Button label="Discard" size="md" variant="ghost" icon={Trash2} style={styles.flex} onPress={() => onDiscard(s.id)} />
          </View>
        </View>
      ))}
      {suggestions.length > 0 ? (
        <AppText variant="caption" color="textMuted">
          {demo
            ? 'Demo suggestions are built from what you typed, not by an AI model.'
            : 'Written by AI from what you shared. Check it’s accurate and true to you before using it.'}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  flex: { flex: 1 },
  error: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface },
  card: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
  },
  row: { flexDirection: 'row', gap: spacing.sm },
});
