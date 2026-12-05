import { CircleAlert, CircleCheck, Info, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ToastConfig, ToastConfigParams } from 'react-native-toast-message';

import { AppText } from '@/components/ui/text';
import { colors, iconSize, radius, spacing, type ColorToken } from '@/theme';

import type { ToastKind } from './toast';

const KINDS: Record<ToastKind, { icon: LucideIcon; tone: ColorToken; label: string }> = {
  success: { icon: CircleCheck, tone: 'like', label: 'Done' },
  error: { icon: CircleAlert, tone: 'danger', label: 'Problem' },
  info: { icon: Info, tone: 'primary', label: 'Note' },
};

/** A Blinger toast: white card, coloured edge and icon, so the kind never relies on colour alone. */
function BlingerToast({
  kind,
  text1,
  text2,
  onPress,
}: { kind: ToastKind } & Pick<ToastConfigParams<unknown>, 'text1' | 'text2' | 'onPress'>) {
  const { icon: Icon, tone, label } = KINDS[kind];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="alert"
      accessibilityLabel={`${label}: ${text1 ?? ''}${text2 ? `. ${text2}` : ''}`}
      style={[styles.card, { borderLeftColor: colors[tone] }]}
    >
      <Icon size={iconSize.md} color={colors[tone]} strokeWidth={2.5} />
      <View style={styles.text}>
        {text1 ? <AppText variant="bodyStrong">{text1}</AppText> : null}
        {text2 ? (
          <AppText variant="caption" color="textMuted">
            {text2}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

export const toastConfig: ToastConfig = {
  success: (p) => <BlingerToast kind="success" text1={p.text1} text2={p.text2} onPress={p.onPress} />,
  error: (p) => <BlingerToast kind="error" text1={p.text1} text2={p.text2} onPress={p.onPress} />,
  info: (p) => <BlingerToast kind="info" text1={p.text1} text2={p.text2} onPress={p.onPress} />,
};

const styles = StyleSheet.create({
  card: {
    width: '92%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderLeftWidth: 4,
    backgroundColor: colors.surface,
    shadowColor: colors.shadow,
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  text: { flex: 1, gap: spacing.xxs },
});
