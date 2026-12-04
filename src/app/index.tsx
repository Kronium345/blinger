import { Redirect } from 'expo-router';

import { useSession } from '@/features/auth/session-provider';

/** Entry point: signed-in members go to Discover, everyone else to Welcome. */
export default function Index() {
  const { status } = useSession();
  return <Redirect href={status === 'signed-in' ? '/discover' : '/welcome'} />;
}
