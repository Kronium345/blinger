import { LocateFixed, MapPin } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Area } from '@/api';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { colors, iconSize, radius, spacing, touchTarget } from '@/theme';

import { searchAreas } from '../rules/nearest-area';
import { useNearestArea } from '../use-nearest-area';

type AreaPickerProps = {
  areas: Area[];
  value: string | null;
  onChange: (areaId: string) => void;
};

const MESSAGES = {
  denied: 'No problem. Choose your area from the list instead.',
  'too-far': 'We couldn’t find a listed area near you. Choose the closest one from the list.',
  failed: 'We couldn’t get your location. Choose your area from the list instead.',
} as const;

/** Area from location (worked out on the device) or from a searchable list. Location is never required. */
export function AreaPicker({ areas, value, onChange }: AreaPickerProps) {
  const { state, locate } = useNearestArea(areas);
  const [listOpen, setListOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = areas.find((a) => a.id === value) ?? null;
  const results = searchAreas(areas, query);

  return (
    <View style={styles.root}>
      {selected ? (
        <View style={styles.selected} accessibilityLiveRegion="polite">
          <MapPin size={iconSize.md} color={colors.text} />
          <AppText variant="label">Your area: {selected.label}</AppText>
        </View>
      ) : null}

      {state.kind === 'found' && state.area.id !== value ? (
        <View style={styles.suggestion}>
          <AppText>
            Near <AppText variant="label">{state.area.label}</AppText>?
          </AppText>
          <Button label={`Use ${state.area.label}`} size="md" onPress={() => onChange(state.area.id)} />
        </View>
      ) : null}
      {state.kind === 'denied' || state.kind === 'too-far' || state.kind === 'failed' ? (
        <AppText color="textMuted" accessibilityLiveRegion="polite">
          {MESSAGES[state.kind]}
        </AppText>
      ) : null}

      <AppText variant="caption" color="textMuted">
        We use your location once, on your phone, to suggest your nearest town or city. Your exact location is never stored or shared.
      </AppText>
      <Button
        label="Use my location"
        variant="secondary"
        icon={LocateFixed}
        size="md"
        loading={state.kind === 'locating'}
        onPress={locate}
      />
      <Button
        label={listOpen ? 'Hide the list' : 'Choose from a list'}
        variant="outline"
        size="md"
        onPress={() => {
          setListOpen((open) => !open);
        }}
      />

      {listOpen || state.kind === 'denied' || state.kind === 'too-far' || state.kind === 'failed' ? (
        <View style={styles.list}>
          <TextField label="Search towns and cities" value={query} onChangeText={setQuery} autoCorrect={false} autoCapitalize="words" />
          <View accessibilityRole="radiogroup" style={styles.rows}>
            {results.map((area) => {
              const isSelected = area.id === value;
              return (
                <Pressable
                  key={area.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={area.label}
                  onPress={() => onChange(area.id)}
                  style={({ pressed }) => [styles.row, isSelected && styles.rowSelected, pressed && styles.pressed]}
                >
                  <AppText variant={isSelected ? 'label' : 'body'}>{area.label}</AppText>
                  {isSelected ? (
                    <AppText variant="caption" color="textMuted">
                      Selected
                    </AppText>
                  ) : null}
                </Pressable>
              );
            })}
            {results.length === 0 ? <AppText color="textMuted">No matches. Try a nearby city.</AppText> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  selected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  suggestion: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  list: { gap: spacing.sm },
  rows: {
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  row: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowSelected: { backgroundColor: colors.surfaceMuted },
  pressed: { opacity: 0.8 },
});
