import { createContext, use, useMemo, useState, type ReactNode } from 'react';

import type { Gender, IdentityOption, ProfileInput, RelationshipGoal, ShowMe } from '@/api';

/**
 * Onboarding answers, kept in memory only (never AsyncStorage or SecureStore): they include the date
 * of birth and optional self-identification. Leaving the app starts onboarding again.
 */
export type OnboardingDraft = {
  agreed: boolean;
  dob: { day: string; month: string; year: string };
  /** Set once the server has accepted the date (POST /profiles/me/age-check). */
  birthDate: string | null;
  displayName: string;
  areaId: string | null;
  gender: Gender | null;
  showMe: ShowMe | null;
  goals: RelationshipGoal[];
  interests: string[];
  customInterests: string[];
  bio: string;
  prompt: { questionId: string; answer: string } | null;
  identities: IdentityOption[];
};

export const EMPTY_DRAFT: OnboardingDraft = {
  agreed: false,
  dob: { day: '', month: '', year: '' },
  birthDate: null,
  displayName: '',
  areaId: null,
  gender: null,
  showMe: null,
  goals: [],
  interests: [],
  customInterests: [],
  bio: '',
  prompt: null,
  identities: [],
};

/** The PUT /profiles/me body that finishes onboarding. */
export function draftToInput(draft: OnboardingDraft, agreementVersion: string): ProfileInput {
  if (!draft.birthDate || !draft.areaId || !draft.gender || !draft.showMe) throw new Error('Onboarding is not complete.');
  return {
    displayName: draft.displayName.trim().replace(/\s+/g, ' '),
    birthDate: draft.birthDate,
    areaId: draft.areaId,
    goals: draft.goals,
    gender: draft.gender,
    showMe: draft.showMe,
    interests: draft.interests,
    customInterests: draft.customInterests,
    bio: draft.bio.trim(),
    prompt: draft.prompt && draft.prompt.answer.trim() ? { ...draft.prompt, answer: draft.prompt.answer.trim() } : null,
    acceptAgreementVersion: agreementVersion,
  };
}

type DraftContextValue = {
  draft: OnboardingDraft;
  update: (patch: Partial<OnboardingDraft>) => void;
};

const DraftContext = createContext<DraftContextValue | null>(null);

export function OnboardingDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const value = useMemo<DraftContextValue>(
    () => ({
      draft,
      update: (patch) => setDraft((current) => ({ ...current, ...patch })),
    }),
    [draft],
  );
  return <DraftContext value={value}>{children}</DraftContext>;
}

export function useOnboardingDraft() {
  const value = use(DraftContext);
  if (!value) throw new Error('useOnboardingDraft must be used inside <OnboardingDraftProvider>.');
  return value;
}
