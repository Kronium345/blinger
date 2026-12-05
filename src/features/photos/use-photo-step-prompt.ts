import { router } from 'expo-router';
import { useEffect } from 'react';

import { takePhotoStep } from './photo-step';

/** Opens the optional "Add photos" step once, when the tabs first appear after onboarding. */
export function usePhotoStepPrompt() {
  useEffect(() => {
    if (!takePhotoStep()) return;
    // Wait a frame so the tabs are mounted before the modal is pushed over them.
    const frame = requestAnimationFrame(() => router.push('/profile/photos'));
    return () => cancelAnimationFrame(frame);
  }, []);
}
