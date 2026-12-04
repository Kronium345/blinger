import { CloudOff } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { useSession } from '@/features/auth/session-provider';
import { spacing } from '@/theme';

/** The profile couldn't be loaded (offline or server trouble). Never sends anyone back to onboarding. */
export function ProfileLoadError({ onRetry }: { onRetry: () => void }) {
  const { signOut } = useSession();
  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.body}>
        <EmptyState icon={CloudOff} title="We can’t reach Blinger" message="Check your connection, then try again." />
        <View style={styles.actions}>
          <Button label="Try again" onPress={onRetry} />
          <Button label="Sign out" variant="ghost" onPress={() => signOut()} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, justifyContent: 'center', gap: spacing.xl },
  actions: { gap: spacing.sm },
});
