import { router } from 'expo-router';
import { ShieldAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { useSession } from '@/features/auth/session-provider';
import { spacing } from '@/theme';

/** Shown when the date of birth given is under 18. The account can't continue. */
export function UnderageScreen() {
  const { signOut } = useSession();
  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.body}>
        <EmptyState
          icon={ShieldAlert}
          title="Blinger is for adults 18 and over"
          message="Based on the date of birth you gave, you can’t use Blinger. You can sign out, or delete your account and the details you’ve entered."
        />
        <View style={styles.actions}>
          <Button label="Sign out" variant="outline" onPress={() => signOut()} />
          <Button label="Delete account" variant="danger" onPress={() => router.push('/account/delete')} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, justifyContent: 'center', gap: spacing.xl },
  actions: { gap: spacing.sm },
});
