import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { dataSource, MOCK_EMAIL_CODE } from '@/api';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';

import { EmailCodeField } from './email-code-field';
import { RESEND_AFTER_S } from './email-sign-in';

/** "Check your email": the 6-digit field, the preview-build hint and a resend button after 30 s. */
export function CodeStep({
  email,
  code,
  onCode,
  error,
  onSubmit,
  onResend,
  busy,
  children,
}: {
  email: string;
  code: string;
  onCode: (code: string) => void;
  error: string | null;
  onSubmit: () => void;
  onResend: () => void;
  busy: boolean;
  /** Extra fields after the code (the new password when resetting). */
  children?: React.ReactNode;
}) {
  const [resendIn, setResendIn] = useState(RESEND_AFTER_S);
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  return (
    <>
      <AppText>If {email.trim()} can be used, a 6-digit code is on its way. It works for 10 minutes. Check your spam folder too.</AppText>
      {dataSource === 'mock' ? (
        <AppText variant="caption" color="textMuted">
          Preview build: no email is sent. Use {MOCK_EMAIL_CODE}.
        </AppText>
      ) : null}
      <EmailCodeField value={code} onChange={onCode} error={error} onSubmit={children ? undefined : onSubmit} />
      {children}
      <View style={styles.resend}>
        <Button
          label={resendIn > 0 ? `Send a new code (${resendIn}s)` : 'Send a new code'}
          variant="ghost"
          size="md"
          disabled={busy || resendIn > 0}
          onPress={() => {
            setResendIn(RESEND_AFTER_S);
            onResend();
          }}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  resend: { alignItems: 'center' },
});
