import { Link, router } from 'expo-router';
import { UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/password-field';
import { AppText } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { showToast } from '@/lib/toast/toast';
import { spacing } from '@/theme';

import { AuthScreen } from './auth-screen';
import { CodeStep } from './code-step';
import { emailSignInError, isCompleteCode, looksLikeEmail, passwordError } from './email-sign-in';
import { useSession } from './session-provider';

/**
 * Create an account: email and password, then the 6-digit code that confirms the address. The address
 * and password stay in this screen's state only (never in a route or URL). The guards then open onboarding.
 */
export function SignUpScreen() {
  const { api, signIn } = useSession();
  const [phase, setPhase] = useState<'details' | 'code'>('details');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);

  const send = async () => {
    const badEmail = looksLikeEmail(email) ? null : 'Enter an email address like name@example.com.';
    const badPassword = passwordError(password);
    setEmailError(badEmail);
    setPwError(badPassword);
    if (badEmail || badPassword) return;
    setBusy(true);
    try {
      await api.auth.signUp(email.trim(), password);
      setCode('');
      setCodeError(null);
      setPhase('code');
    } catch (e) {
      showToast({ type: 'error', title: 'Couldn’t create your account', message: emailSignInError(e) });
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!isCompleteCode(code)) {
      setCodeError('Enter all 6 digits.');
      return;
    }
    setBusy(true);
    try {
      await signIn(await api.auth.confirmSignUp(email.trim(), code));
      showToast({ type: 'success', title: 'Account created', message: 'Now let’s set up your profile.' });
    } catch (e) {
      const message = emailSignInError(e);
      setCodeError(message);
      showToast({ type: 'error', title: 'That didn’t work', message });
      setBusy(false);
    }
  };

  if (phase === 'code') {
    return (
      <AuthScreen title="Check your email" busy={busy} onBack={() => setPhase('details')}>
        <CodeStep email={email} code={code} onCode={setCode} error={codeError} onSubmit={confirm} onResend={send} busy={busy} />
        <Button label="Confirm and continue" loading={busy} onPress={confirm} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="Create your account" intro="Use your email and a password. We’ll send a code to confirm it’s yours." busy={busy}>
      <TextField
        label="Email address"
        value={email}
        onChangeText={setEmail}
        error={emailError}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={254}
        autoFocus
      />
      <PasswordField
        label="Password"
        purpose="new"
        hint="At least 10 characters. A short phrase you’ll remember works well."
        value={password}
        onChangeText={setPassword}
        error={pwError}
        onSubmitEditing={send}
      />
      <Button label="Create account" icon={UserPlus} loading={busy} onPress={send} />
      <AppText variant="caption" color="textMuted">
        Your email is never shown to other members. You’ll accept our Terms and Community Guidelines while setting up your profile.{' '}
        <Link href="/privacy" style={styles.link}>
          Privacy
        </Link>
      </AppText>
      <Button
        label="Already have an account? Sign in"
        variant="ghost"
        size="md"
        disabled={busy}
        onPress={() => router.replace('/auth/sign-in')}
      />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: 'underline', paddingVertical: spacing.xs },
});
