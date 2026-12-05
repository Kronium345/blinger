import type { MyProfile, ProfileInput } from '@/api';

/**
 * A PUT /profiles/me body that keeps everything as it is, with `patch` applied. Used by the gender
 * step for profiles from before it was asked. Throws if the profile can't be saved as it stands.
 */
export function profileToInput(profile: MyProfile, patch: Partial<ProfileInput>): ProfileInput {
  const input: Partial<ProfileInput> = {
    displayName: profile.displayName,
    areaId: profile.areaId ?? undefined,
    goals: profile.goals,
    gender: profile.gender ?? undefined,
    showMe: profile.showMe ?? undefined,
    interests: profile.interests,
    customInterests: profile.customInterests,
    bio: profile.bio,
    prompt: profile.prompt?.questionId ? { questionId: profile.prompt.questionId, answer: profile.prompt.answer } : null,
    ...patch,
  };
  if (!input.areaId || !input.gender || !input.showMe) throw new Error('Profile is missing required answers.');
  return input as ProfileInput;
}
