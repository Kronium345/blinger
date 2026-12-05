import { router } from 'expo-router';
import { CreditCard, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ApiError, dataSource, MOCK_EMAIL_CODE } from '@/api';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { EmailCodeField } from '@/features/auth/email-code-field';
import { emailSignInError, isCompleteCode } from '@/features/auth/email-sign-in';
import { useSession } from '@/features/auth/session-provider';
import { useAppleSignIn } from '@/features/auth/use-apple-sign-in';
import { useGoogleSignIn } from '@/features/auth/use-google-sign-in';
import { useManageSubscription, useMembership } from '@/features/membership/use-membership';
import { showBanner } from '@/lib/notifications/banner';
import { colors, radius, spacing } from '@/theme';

const DELETED = [
  'Your account and profile, photos, interests and goals',
  'Any identity details you chose to share',
  'Your likes, matches, messages and Break the Ice answers',
  'Your Spark Coach requests and usage',
];

/**
 * In-app account deletion (Google Play / App Store 5.1.1(v)). Explains what goes and what stays,
 * offers subscription management without blocking deletion, re-authenticates Apple/Google
 * members, then calls DELETE /users/me. Keep in step with /delete-account.
 */
export function DeleteAccountFlow() {
  const { session, api, signIn, deleteAccount } = useSession();
  const { isPlus, subscription } = useMembership();
  const manage = useManageSubscription();
  const apple = useAppleSignIn();
  const google = useGoogleSignIn();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const renewing = isPlus && subscription?.willRenew !== false;
  const provider = session?.provider;
  // Email members confirm with a fresh code (deletion needs a sign-in from the last 10 minutes).
  const emailReauth = provider === 'email' && !!session?.email;
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');

  const sendCode = async () => {
    if (!session?.email) return;
    setError(null);
    setBusy(true);
    try {
      await api.auth.startEmail(session.email);
      setCode('');
      setCodeSent(true);
    } catch (e) {
      setError(emailSignInError(e));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setError(null);
    setBusy(true);
    try {
      let token: string | undefined;
      if (emailReauth && session.email) {
        if (!isCompleteCode(code)) {
          setError('Enter the 6-digit code we emailed you.');
          setBusy(false);
          return;
        }
        try {
          await signIn(await api.auth.verifyEmail(session.email, code));
        } catch (e) {
          setError(emailSignInError(e));
          setBusy(false);
          return; // Wrong code: nothing deleted.
        }
      } else if (provider === 'apple' || provider === 'google') {
        const fresh = await (provider === 'apple' ? apple : google).reauthenticate();
        if (!fresh) {
          setBusy(false);
          return; // Cancelled: nothing deleted.
        }
        token = fresh;
      }
      await deleteAccount(token);
      showBanner({ title: 'Account deleted', message: 'Your Blinger account has been closed.' });
      router.replace('/welcome');
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === 'NETWORK'
          ? 'You seem to be offline. Nothing was deleted. Try again when you’re connected.'
          : 'Your account wasn’t deleted. Please try again, or email support from the Support page.',
      );
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="title">Delete your account</AppText>
        <AppText variant="body">This closes your Blinger account straight away. You can’t undo it.</AppText>

        <View style={styles.card}>
          <AppText variant="heading">What’s deleted</AppText>
          {DELETED.map((item) => (
            <AppText key={item} variant="body">
              • {item}
            </AppText>
          ))}
        </View>

        <View style={styles.card}>
          <AppText variant="heading">What’s kept</AppText>
          <AppText variant="body">
            Reports and moderation decisions involving your account, with restricted access, for the period in our Privacy
            Policy. Apple, Google and RevenueCat keep purchase records as the law requires.
          </AppText>
        </View>

        {renewing ? (
          <View style={styles.card} accessibilityRole="alert">
            <AppText variant="heading">Your Blinger Plus subscription</AppText>
            <AppText variant="body">
              Deleting your account doesn’t cancel it. Cancel it in your store’s subscription settings so you aren’t charged
              again. You can do that before or after deleting.
            </AppText>
            <Button
              label="Manage subscription"
              variant="outline"
              size="md"
              icon={CreditCard}
              onPress={async () => {
                if (!(await manage())) {
                  showBanner({ title: 'Preview build', message: 'In the store build this opens your subscription settings.' });
                }
              }}
            />
          </View>
        ) : null}

        {provider === 'apple' || provider === 'google' ? (
          <AppText variant="caption" color="textMuted">
            To confirm it’s you, you’ll sign in with {provider === 'apple' ? 'Apple' : 'Google'} once more.
          </AppText>
        ) : null}
        {emailReauth ? (
          codeSent ? (
            <>
              <AppText variant="caption" color="textMuted">
                We’ve emailed a code to {session.email}. Enter it to confirm it’s you.
                {dataSource === 'mock' ? ` Preview build: use ${MOCK_EMAIL_CODE}.` : ''}
              </AppText>
              <EmailCodeField value={code} onChange={setCode} />
            </>
          ) : (
            <AppText variant="caption" color="textMuted">
              To confirm it’s you, we’ll email a 6-digit code to {session.email}.
            </AppText>
          )
        ) : null}

        {error ? (
          <AppText variant="body" color="danger" accessibilityRole="alert">
            {error}
          </AppText>
        ) : null}

        {emailReauth && !codeSent ? (
          <Button label="Email me a code" variant="danger" icon={Trash2} loading={busy} onPress={sendCode} />
        ) : (
          <Button label="Delete my account" variant="danger" icon={Trash2} loading={busy} onPress={confirm} />
        )}
        <Button label="Keep my account" variant="ghost" disabled={busy} onPress={() => router.back()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingVertical: spacing.lg, paddingBottom: spacing.xxxl },
  card: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface },
});
