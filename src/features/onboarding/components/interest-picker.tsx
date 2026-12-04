import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ProfileOptions } from '@/api';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ToggleChip } from '@/components/ui/toggle-chip';
import { colors, iconSize, radius, spacing, touchTarget } from '@/theme';

import { curatedMatch, customTagError, normaliseTag } from '../rules/interests';

type InterestPickerProps = {
  options: ProfileOptions;
  interests: string[];
  customInterests: string[];
  onChange: (next: { interests: string[]; customInterests: string[] }) => void;
};

/** Grouped curated interests plus up to N of the member's own tags, with a running count. */
export function InterestPicker({ options, interests, customInterests, onChange }: InterestPickerProps) {
  const { limits } = options;
  const [tag, setTag] = useState('');
  const [tagError, setTagError] = useState<string | null>(null);
  const total = interests.length + customInterests.length;
  const full = total >= limits.interests.max;
  const curated = options.interestGroups.flatMap((g) => g.interests);

  function toggle(interest: string) {
    if (interests.includes(interest))
      onChange({
        interests: interests.filter((i) => i !== interest),
        customInterests,
      });
    else if (!full) onChange({ interests: [...interests, interest], customInterests });
  }

  function addTag() {
    const listed = curatedMatch(tag, curated);
    if (listed) {
      if (!interests.includes(listed) && !full) onChange({ interests: [...interests, listed], customInterests });
      setTag('');
      setTagError(null);
      return;
    }
    const error = full
      ? `You’ve picked ${limits.interests.max}. Remove one to add your own.`
      : customInterests.length >= limits.customInterests.max
        ? `You can add up to ${limits.customInterests.max} of your own.`
        : customTagError(tag, [...interests, ...customInterests], limits.customInterests);
    setTagError(error);
    if (error) return;
    onChange({
      interests,
      customInterests: [...customInterests, normaliseTag(tag)],
    });
    setTag('');
  }

  return (
    <View style={styles.root}>
      <AppText variant="label" accessibilityLiveRegion="polite">
        {total} of {limits.interests.min}–{limits.interests.max} chosen
      </AppText>
      {options.interestGroups.map((group) => (
        <View key={group.id} style={styles.group}>
          <AppText variant="heading" accessibilityRole="header">
            {group.label}
          </AppText>
          <View style={styles.wrap}>
            {group.interests.map((interest) => {
              const selected = interests.includes(interest);
              return (
                <ToggleChip
                  key={interest}
                  label={interest}
                  selected={selected}
                  disabled={!selected && full}
                  onToggle={() => toggle(interest)}
                />
              );
            })}
          </View>
        </View>
      ))}

      <View style={styles.group}>
        <AppText variant="heading" accessibilityRole="header">
          Add your own
        </AppText>
        {customInterests.length ? (
          <View style={styles.wrap}>
            {customInterests.map((own) => (
              <Pressable
                key={own}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${own}`}
                onPress={() =>
                  onChange({
                    interests,
                    customInterests: customInterests.filter((c) => c !== own),
                  })
                }
                style={styles.own}
              >
                <AppText variant="caption" color="onPrimary">
                  {own}
                </AppText>
                <X size={iconSize.sm} color={colors.onPrimary} />
              </Pressable>
            ))}
          </View>
        ) : null}
        <TextField
          label={`Your own interest (up to ${limits.customInterests.max})`}
          hint="Letters, numbers, spaces, & or -. No links or usernames."
          value={tag}
          onChangeText={(text) => {
            setTag(text);
            setTagError(null);
          }}
          maxLength={limits.customInterests.maxLength}
          error={tagError}
          onSubmitEditing={addTag}
          returnKeyType="done"
        />
        <Button label="Add" size="md" variant="outline" onPress={addTag} disabled={!tag.trim()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  group: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  own: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
});
