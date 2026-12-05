import { Redirect } from 'expo-router';

import { useSession } from '@/features/auth/session-provider';
import { useOnboardingStatus } from '@/features/onboarding/use-onboarding-status';

/** Entry point and the default redirect for guarded routes: sends each member where they belong. */
export default function Index() {
  const { status } = useSession();
  const { onboarding } = useOnboardingStatus();
  if (status !== 'signed-in') return <Redirect href="/welcome" />;
  // The root layout covers the screen until the profile has loaded; redirect once it decides.
  if (onboarding === 'loading' || onboarding === 'error') return null;
  if (onboarding === 'needed') return <Redirect href="/onboarding" />;
  if (onboarding === 'underage') return <Redirect href="/underage" />;
  if (onboarding === 'incomplete') return <Redirect href="/profile/gender" />;
  return <Redirect href="/discover" />;
}
