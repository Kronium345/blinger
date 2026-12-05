import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { PHOTO_LIMIT, canBeMainPhoto, type MyPhoto } from '@/api';
import { AppText } from '@/components/ui/text';
import { colors, iconSize, radius, spacing } from '@/theme';

import { myPhotosKey } from './photo-keys';
import { canMovePhoto } from './photo-order';

type PhotoGridProps = {
  photos: MyPhoto[];
  selectedId: string | null;
  onSelect: (photoId: string | null) => void;
  onAdd: () => void;
  onMove: (photoId: string, step: -1 | 1) => void;
  onDelete: (photoId: string) => void;
  disabled?: boolean;
};

const COLUMNS = 3;

/**
 * Six square slots. Tapping a photo selects it (the actions appear below the grid); screen readers
 * get Move earlier, Move later and Delete as actions on each photo. Empty slots add a photo.
 * Photos that don't show just one face are labelled "Can't be main" (text, not colour) and can't be
 * moved into slot 1. No animations, so nothing moves on its own.
 */
export function PhotoGrid({ photos, selectedId, onSelect, onAdd, onMove, onDelete, disabled }: PhotoGridProps) {
  const queryClient = useQueryClient();
  const slots = Array.from({ length: PHOTO_LIMIT }, (_, i) => photos[i] ?? null);
  const firstEmpty = photos.length;

  return (
    <View style={styles.grid}>
      {slots.map((photo, index) => {
        if (!photo) {
          // Only the first empty slot is a button; the rest are quiet placeholders.
          const isNext = index === firstEmpty;
          return (
            <View key={`empty-${index}`} style={styles.cell}>
              <Pressable
                onPress={onAdd}
                disabled={!isNext || disabled}
                accessible={isNext}
                accessibilityRole="button"
                accessibilityLabel="Add a photo"
                accessibilityState={{ disabled: !!disabled }}
                importantForAccessibility={isNext ? 'yes' : 'no-hide-descendants'}
                style={({ pressed }) => [styles.slot, styles.empty, pressed && styles.pressed]}
              >
                {isNext ? <Plus size={iconSize.lg} color={colors.textMuted} /> : null}
              </Pressable>
            </View>
          );
        }
        const selected = photo.id === selectedId;
        const position = index + 1;
        const actions = [
          ...(canMovePhoto(photos, photo.id, -1) ? [{ name: 'earlier', label: 'Move earlier' }] : []),
          ...(canMovePhoto(photos, photo.id, 1) ? [{ name: 'later', label: 'Move later' }] : []),
          { name: 'delete', label: 'Delete' },
        ];
        const notMain = !canBeMainPhoto(photo);
        const badge = photo.status === 'pending' ? 'In review' : position === 1 ? 'Main' : notMain ? 'Can’t be main' : null;
        return (
          <View key={photo.id} style={styles.cell}>
            <Pressable
              onPress={() => onSelect(selected ? null : photo.id)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={`Photo ${position} of ${photos.length}${position === 1 ? ', shown first on your profile' : ''}${
                notMain ? ', can’t be your main photo because it doesn’t show just one face' : ''
              }${photo.status === 'pending' ? ', waiting for review' : ''}. Actions available`}
              accessibilityState={{ selected, disabled: !!disabled }}
              accessibilityActions={actions}
              onAccessibilityAction={({ nativeEvent }) => {
                if (nativeEvent.actionName === 'earlier') onMove(photo.id, -1);
                else if (nativeEvent.actionName === 'later') onMove(photo.id, 1);
                else if (nativeEvent.actionName === 'delete') onDelete(photo.id);
              }}
              style={({ pressed }) => [styles.slot, selected && styles.selected, pressed && styles.pressed]}
            >
              <Image
                source={{ uri: photo.thumbUrl, cacheKey: `${photo.id}-thumb` }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                cachePolicy="memory-disk"
                accessible={false}
                // A signed URL expired: fetch fresh ones.
                onError={() => void queryClient.invalidateQueries({ queryKey: myPhotosKey })}
              />
              {badge ? (
                <View style={styles.badge}>
                  <AppText variant="caption" color="textInverse" numberOfLines={1}>
                    {badge}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xxs },
  cell: { width: `${100 / COLUMNS}%`, padding: spacing.xxs },
  slot: {
    aspectRatio: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { borderStyle: 'dashed', borderColor: colors.borderStrong, backgroundColor: colors.surface },
  selected: { borderColor: colors.focus },
  pressed: { opacity: 0.8 },
  badge: {
    position: 'absolute',
    left: spacing.xs,
    bottom: spacing.xs,
    maxWidth: '85%',
    paddingHorizontal: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceInverse,
  },
});
