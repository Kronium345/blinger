import { TextField } from '@/components/ui/text-field';
import { EMAIL_CODE_LENGTH } from '@/api';

import { cleanCode } from './email-sign-in';

/** The 6-digit code field: numeric keyboard, one-time-code autofill on iOS and Android. */
export function EmailCodeField({
  value,
  onChange,
  error,
  onSubmit,
}: {
  value: string;
  onChange: (code: string) => void;
  error?: string | null;
  onSubmit?: () => void;
}) {
  return (
    <TextField
      label="6-digit code"
      value={value}
      onChangeText={(text) => onChange(cleanCode(text))}
      error={error}
      keyboardType="number-pad"
      textContentType="oneTimeCode"
      autoComplete="one-time-code"
      maxLength={EMAIL_CODE_LENGTH}
      returnKeyType="done"
      onSubmitEditing={onSubmit}
      autoFocus
    />
  );
}
