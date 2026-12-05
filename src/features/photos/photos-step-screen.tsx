import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { spacing } from '@/theme';

import { PhotoManager } from './photo-manager';
import { usePhotoActions } from './use-photo-actions';

/**
 * The optional "Add photos" step, shown once right after onboarding saves the profile. Skipping keeps
 * the abstract art; photos can be added later from Edit profile.
 */
export function PhotosStepScreen() {
  const { photos, busy } = usePhotoActions();
  return (
    <Screen edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppText variant="overline" color="textMuted">
          Optional
        </AppText>
        <AppText variant="title">Add photos</AppText>
        <AppText color="textMuted">
          Your profile is ready. Add up to 6 photos now, or skip and add them any time from Profile › Edit profile.
        </AppText>
        <PhotoManager />
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={photos.length > 0 ? 'Done' : 'Skip for now'}
          variant={photos.length > 0 ? 'primary' : 'ghost'}
          disabled={busy}
          onPress={() => router.back()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingVertical: spacing.md, paddingBottom: spacing.xl },
  footer: { paddingVertical: spacing.md },
});
