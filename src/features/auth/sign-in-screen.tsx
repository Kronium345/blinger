import { router } from 'expo-router';
import { LogIn } from 'lucide-react-native';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/password-field';
import { TextField } from '@/components/ui/text-field';
import { showToast } from '@/lib/toast/toast';

import { AuthScreen } from './auth-screen';
import { emailSignInError, looksLikeEmail } from './email-sign-in';
import { useSession } from './session-provider';

/** Sign in with email and password. A wrong password and an unknown address get the same message. */
export function SignInScreen() {
  const { api, signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!looksLikeEmail(email) || !password) {
      setError('Enter your email address and password.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      // The root layout's guards take over from here (onboarding or the tabs).
      await signIn(await api.auth.signInWithPassword(email.trim(), password));
      showToast({ type: 'success', title: 'Welcome back' });
    } catch (e) {
      const message = emailSignInError(e);
      setError(message);
      showToast({ type: 'error', title: 'Couldn’t sign you in', message });
      setBusy(false);
    }
  };

  return (
    <AuthScreen title="Sign in" busy={busy}>
      <TextField
        label="Email address"
        value={email}
        onChangeText={setEmail}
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
        purpose="current"
        value={password}
        onChangeText={setPassword}
        error={error}
        onSubmitEditing={submit}
      />
      <Button label="Sign in" icon={LogIn} loading={busy} onPress={submit} />
      <Button label="Forgot password?" variant="ghost" size="md" disabled={busy} onPress={() => router.push('/auth/forgot')} />
      <Button
        label="New to Blinger? Create an account"
        variant="ghost"
        size="md"
        disabled={busy}
        onPress={() => router.replace('/auth/sign-up')}
      />
    </AuthScreen>
  );
}
