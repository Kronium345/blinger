import { Mars, Venus, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import type { Gender, ProfileOptions, ShowMe } from '@/api';
import { AppText } from '@/components/ui/text';
import { ToggleChip } from '@/components/ui/toggle-chip';
import { spacing } from '@/theme';

import { ChoiceCard } from './choice-card';

// Both in the same brand colours: nothing about the choice is colour-coded.
const GENDER_ICONS: Record<Gender, LucideIcon> = { man: Mars, woman: Venus };

type Props = {
  options: Pick<ProfileOptions, 'genders' | 'showMe'>;
  gender: Gender | null;
  showMe: ShowMe | null;
  onChange: (patch: { gender?: Gender; showMe?: ShowMe }) => void;
};

/** "I'm a…" (shown on your profile) and "Show me" (private), as used in onboarding and Edit profile. */
export function GenderPicker({ options, gender, showMe, onChange }: Props) {
  return (
    <View style={styles.root}>
      <AppText variant="heading" accessibilityRole="header">
        I’m a…
      </AppText>
      <View accessibilityRole="radiogroup" style={styles.cards}>
        {options.genders.map((g) => (
          <ChoiceCard
            key={g.id}
            single
            icon={GENDER_ICONS[g.id]}
            label={g.label}
            selected={gender === g.id}
            onPress={() => onChange({ gender: g.id })}
          />
        ))}
      </View>
      <AppText variant="caption" color="textMuted">
        Shown on your profile.
      </AppText>

      <AppText variant="heading" accessibilityRole="header" style={styles.section}>
        Show me
      </AppText>
      <View accessibilityRole="radiogroup" style={styles.chips}>
        {options.showMe.map((s) => (
          <ToggleChip key={s.id} single label={s.label} selected={showMe === s.id} onToggle={() => onChange({ showMe: s.id })} />
        ))}
      </View>
      <AppText variant="caption" color="textMuted">
        Private: only you see this. We use it only to choose who you see and who sees you, both ways. Change it any time in Edit profile.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  cards: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  section: { marginTop: spacing.md },
});
