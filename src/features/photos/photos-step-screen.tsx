import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { ONBOARDING_STEPS } from '@/features/onboarding/components/onboarding-step';
import { spacing } from '@/theme';

import { PhotoManager } from './photo-manager';
import { usePhotoActions } from './use-photo-actions';

/**
 * The last onboarding step, "Add your photos", shown once right after onboarding saves the profile
 * (uploads need it). Optional: skipping keeps the abstract art; photos can be added later in Edit profile.
 */
export function PhotosStepScreen() {
  const { photos, busy } = usePhotoActions();
  return (
    <Screen edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppText variant="caption" color="textMuted" accessibilityLabel={`Step ${ONBOARDING_STEPS} of ${ONBOARDING_STEPS}, optional`}>
          Step {ONBOARDING_STEPS} of {ONBOARDING_STEPS} · Optional
        </AppText>
        <AppText variant="title">Add your photos</AppText>
        <AppText color="textMuted">
          Your profile is saved. Photos help people recognise you: take one now or choose from your library. You can add up to 6 now
          or later in Edit profile.
        </AppText>
        <PhotoManager />
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={photos.length > 0 ? 'Continue' : 'Skip for now'}
          variant={photos.length > 0 ? 'primary' : 'outline'}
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
