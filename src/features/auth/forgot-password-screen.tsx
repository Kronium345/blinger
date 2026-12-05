import { KeyRound, Mail } from 'lucide-react-native';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/password-field';
import { TextField } from '@/components/ui/text-field';
import { showToast } from '@/lib/toast/toast';

import { AuthScreen } from './auth-screen';
import { CodeStep } from './code-step';
import { emailSignInError, isCompleteCode, looksLikeEmail, passwordError } from './email-sign-in';
import { useSession } from './session-provider';

/** Forgot password: email → code and a new password on the same screen → signed in. */
export function ForgotPasswordScreen() {
  const { api, signIn } = useSession();
  const [phase, setPhase] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const send = async () => {
    if (!looksLikeEmail(email)) {
      setEmailError('Enter an email address like name@example.com.');
      return;
    }
    setEmailError(null);
    setBusy(true);
    try {
      await api.auth.forgotPassword(email.trim());
      setCode('');
      setPhase('reset');
    } catch (e) {
      showToast({ type: 'error', title: 'Couldn’t send the code', message: emailSignInError(e) });
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    const badCode = isCompleteCode(code) ? null : 'Enter all 6 digits.';
    const badPassword = passwordError(password);
    setCodeError(badCode);
    setPwError(badPassword);
    if (badCode || badPassword) return;
    setBusy(true);
    try {
      await signIn(await api.auth.resetPassword(email.trim(), code, password));
      showToast({ type: 'success', title: 'Password updated', message: 'You’re signed in. Other devices have been signed out.' });
    } catch (e) {
      const message = emailSignInError(e);
      setCodeError(message);
      showToast({ type: 'error', title: 'Couldn’t update your password', message });
      setBusy(false);
    }
  };

  if (phase === 'reset') {
    return (
      <AuthScreen title="Choose a new password" busy={busy} onBack={() => setPhase('email')}>
        <CodeStep email={email} code={code} onCode={setCode} error={codeError} onSubmit={reset} onResend={send} busy={busy}>
          <PasswordField
            label="New password"
            purpose="new"
            hint="At least 10 characters."
            value={password}
            onChangeText={setPassword}
            error={pwError}
            onSubmitEditing={reset}
          />
        </CodeStep>
        <Button label="Update password" icon={KeyRound} loading={busy} onPress={reset} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="Forgot your password?" intro="Enter your email and we’ll send a code to set a new one." busy={busy}>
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
        returnKeyType="send"
        onSubmitEditing={send}
        autoFocus
      />
      <Button label="Send code" icon={Mail} loading={busy} onPress={send} />
    </AuthScreen>
  );
}
