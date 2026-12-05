import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { ApiError } from '@/api';
import { useSession } from '@/features/auth/session-provider';
import { queuePhotoStep } from '@/features/photos/photo-step';
import { showBanner } from '@/lib/notifications/banner';

import { draftToInput, type OnboardingDraft } from './onboarding-draft';
import { myProfileKey } from './use-onboarding-status';

/** Where to send the member to fix a field the server refused. */
const FIELD_STEP: Record<string, string> = {
  displayName: '/onboarding/basics',
  areaId: '/onboarding/basics',
  interests: '/onboarding/interests',
  customInterests: '/onboarding/interests',
  bio: '/onboarding/about',
  prompt: '/onboarding/about',
  birthDate: '/onboarding/birthday',
};

export type FinishError = { message: string; fixAt: string | null };

/**
 * Saves the profile (PUT /profiles/me), then the optional self-identification, and only then marks
 * onboarding complete, which swaps the onboarding stack for the tabs.
 */
export function useFinishOnboarding() {
  const { api } = useSession();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<FinishError | null>(null);

  async function finish(draft: OnboardingDraft, selfId: { consentVersion: string } | null) {
    setSaving(true);
    setError(null);
    try {
      const options = await api.me.options();
      const profile = await api.me.saveProfile(draftToInput(draft, options.agreementVersion));
      if (selfId && draft.identities.length > 0) {
        try {
          await api.me.saveSelfIdentification(draft.identities, selfId.consentVersion);
        } catch {
          showBanner({
            title: 'Your profile is ready',
            message: 'We couldn’t save your optional answer. You can add it from Profile › Privacy.',
          });
        }
      }
      // Offer the optional photos step once the tabs appear (uploads need the saved profile).
      queuePhotoStep();
      queryClient.setQueryData(myProfileKey, profile);
      await queryClient.invalidateQueries({ queryKey: ['discovery'] });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'UNDERAGE') {
        await queryClient.invalidateQueries({ queryKey: myProfileKey });
        return;
      }
      const field = e instanceof ApiError ? (e.details as { field?: string } | undefined)?.field : undefined;
      const fixAt =
        e instanceof ApiError && e.code === 'INVALID_INTEREST' ? FIELD_STEP.interests! : field ? (FIELD_STEP[field] ?? null) : null;
      setError({
        message: e instanceof ApiError ? e.message : 'Something went wrong. Please try again.',
        fixAt,
      });
    } finally {
      setSaving(false);
    }
  }

  return { finish, saving, error };
}
