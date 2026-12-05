import { router } from 'expo-router';
import { ArrowLeft, Mail } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { dataSource, MOCK_EMAIL_CODE } from '@/api';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { spacing } from '@/theme';

import { EmailCodeField } from './email-code-field';
import { emailSignInError, isCompleteCode, looksLikeEmail, RESEND_AFTER_S } from './email-sign-in';
import { useSession } from './session-provider';

/**
 * Sign in with a 6-digit code sent by email. One screen with two phases, so the address stays in
 * memory and never appears in a route or URL. The first sign-in creates the account.
 */
export function EmailSignInScreen() {
  const { api, signIn } = useSession();
  const [phase, setPhase] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const send = async () => {
    if (!looksLikeEmail(email)) {
      setError('Enter an email address like name@example.com.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await api.auth.startEmail(email.trim());
      setCode('');
      setPhase('code');
      setResendIn(RESEND_AFTER_S);
    } catch (e) {
      setError(emailSignInError(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!isCompleteCode(code)) {
      setError('Enter all 6 digits.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      // The root layout's guards take over from here (onboarding or the tabs).
      await signIn(await api.auth.verifyEmail(email.trim(), code));
    } catch (e) {
      setError(emailSignInError(e));
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Button
            label="Back"
            variant="ghost"
            size="md"
            icon={ArrowLeft}
            style={styles.back}
            disabled={busy}
            onPress={() => {
              if (phase === 'code') {
                setPhase('email');
                setError(null);
              } else router.back();
            }}
          />
          {phase === 'email' ? (
            <>
              <AppText variant="title">Continue with email</AppText>
              <AppText>We’ll email you a 6-digit code. No password to remember.</AppText>
              <TextField
                label="Email address"
                value={email}
                onChangeText={setEmail}
                error={error}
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
              <AppText variant="caption" color="textMuted">
                We use your email only to sign you in and to contact you about your account. It’s never shown to other members.
              </AppText>
            </>
          ) : (
            <>
              <AppText variant="title">Check your email</AppText>
              <AppText>
                If {email.trim()} can be used with Blinger, a code is on its way. It works for 10 minutes. Check your spam folder too.
              </AppText>
              {dataSource === 'mock' ? (
                <AppText variant="caption" color="textMuted">
                  Preview build: no email is sent. Use {MOCK_EMAIL_CODE}.
                </AppText>
              ) : null}
              <EmailCodeField value={code} onChange={setCode} error={error} onSubmit={verify} />
              <Button label="Sign in" loading={busy} onPress={verify} />
              <View style={styles.row}>
                <Button
                  label={resendIn > 0 ? `Send a new code (${resendIn}s)` : 'Send a new code'}
                  variant="ghost"
                  size="md"
                  disabled={busy || resendIn > 0}
                  onPress={send}
                />
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: spacing.lg, paddingVertical: spacing.lg },
  back: { alignSelf: 'flex-start' },
  row: { alignItems: 'center' },
});
