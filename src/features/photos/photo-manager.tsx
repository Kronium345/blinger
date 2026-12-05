import { router } from 'expo-router';
import { ArrowLeft, ArrowRight, Camera, ImagePlus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { PHOTO_LIMIT, canBeMainPhoto } from '@/api';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { colors, radius, spacing } from '@/theme';

import { PhotoGrid } from './photo-grid';
import { canMovePhoto, photosHiddenFromOthers } from './photo-order';
import { usePhotoActions } from './use-photo-actions';

/** Shown above the upload buttons, as plain text (AGENTS.md › Photos). */
export const COMMUNITY_NOTE =
  'Photos of you only. No nudity, no children, no contact details or QR codes. Breaking these gets photos removed and may end your account.';

/**
 * Photos section for Edit profile and the "Add photos" step: the grid, actions for the selected
 * photo, the community note and the camera / library buttons.
 */
export function PhotoManager() {
  const actions = usePhotoActions();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const selectedIndex = actions.photos.findIndex((p) => p.id === selectedId);
  const selected = selectedIndex >= 0 ? actions.photos[selectedIndex] : undefined;

  function askDelete(photoId: string) {
    setSelectedId(photoId);
    setConfirmDelete(photoId);
  }
  function remove(photoId: string) {
    actions.remove(photoId);
    setConfirmDelete(null);
    setSelectedId(null);
  }

  return (
    <View style={styles.section}>
      <View style={styles.titleRow}>
        <AppText variant="heading" accessibilityRole="header">
          Photos
        </AppText>
        <AppText variant="caption" color="textMuted">
          {actions.photos.length} of {PHOTO_LIMIT}
        </AppText>
      </View>
      <AppText variant="caption" color="textMuted">
        Optional. Your first photo leads your profile and must show just you, face visible. The others can be anything; without
        photos, your profile shows abstract art.
      </AppText>
      {photosHiddenFromOthers(actions.photos) ? (
        <View style={styles.note}>
          <AppText variant="caption">
            Others can’t see your photos right now. Add a photo of just you, or move one first, so they show on your profile.
          </AppText>
        </View>
      ) : null}

      {actions.loading ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading your photos" />
      ) : actions.loadError ? (
        <View style={styles.inline}>
          <AppText variant="caption" color="danger" accessibilityRole="alert">
            Couldn’t load your photos.
          </AppText>
          <Button label="Try again" variant="outline" size="md" onPress={() => void actions.retryLoad()} />
        </View>
      ) : (
        <PhotoGrid
          photos={actions.photos}
          selectedId={selectedId}
          onSelect={(id) => {
            setSelectedId(id);
            setConfirmDelete(null);
          }}
          onAdd={() => void actions.pickFromLibrary()}
          onMove={actions.move}
          onDelete={askDelete}
          disabled={actions.busy}
        />
      )}

      {selected ? (
        confirmDelete === selected.id ? (
          <View style={styles.panel}>
            <AppText variant="bodyStrong">Delete photo {selectedIndex + 1}?</AppText>
            <AppText variant="caption" color="textMuted">
              It’s removed from your profile straight away.
            </AppText>
            <View style={styles.row}>
              <Button label="Delete" variant="danger" size="md" icon={Trash2} onPress={() => remove(selected.id)} style={styles.flex} />
              <Button label="Keep" variant="outline" size="md" onPress={() => setConfirmDelete(null)} style={styles.flex} />
            </View>
          </View>
        ) : (
          <View style={styles.panel}>
            <AppText variant="label">Photo {selectedIndex + 1} selected</AppText>
            {!canBeMainPhoto(selected) ? (
              <AppText variant="caption" color="textMuted">
                This photo doesn’t show just one face, so it can’t be your main photo. It can go anywhere else.
              </AppText>
            ) : null}
            <View style={styles.row}>
              <Button
                label="Earlier"
                accessibilityLabel="Move earlier"
                variant="outline"
                size="md"
                icon={ArrowLeft}
                disabled={!canMovePhoto(actions.photos, selected.id, -1) || actions.busy}
                onPress={() => actions.move(selected.id, -1)}
                style={styles.flex}
              />
              <Button
                label="Later"
                accessibilityLabel="Move later"
                variant="outline"
                size="md"
                icon={ArrowRight}
                disabled={!canMovePhoto(actions.photos, selected.id, 1) || actions.busy}
                onPress={() => actions.move(selected.id, 1)}
                style={styles.flex}
              />
              <Button
                label="Delete"
                variant="ghost"
                size="md"
                icon={Trash2}
                disabled={actions.busy}
                onPress={() => setConfirmDelete(selected.id)}
                style={styles.flex}
              />
            </View>
          </View>
        )
      ) : null}

      {actions.error ? (
        <AppText variant="caption" color="danger" accessibilityRole="alert">
          {actions.error}
        </AppText>
      ) : null}

      <View style={styles.note}>
        <AppText variant="caption">{COMMUNITY_NOTE}</AppText>
      </View>

      {actions.canAdd ? (
        <View style={styles.row}>
          {Platform.OS === 'web' ? null : (
            <Button
              label="Take a photo"
              variant="secondary"
              size="md"
              icon={Camera}
              disabled={actions.busy}
              onPress={() => router.push('/profile/camera')}
              style={styles.flex}
            />
          )}
          <Button
            label={actions.uploading ? 'Uploading…' : 'Choose photo'}
            accessibilityLabel="Choose a photo from your library"
            variant="outline"
            size="md"
            icon={ImagePlus}
            loading={actions.uploading}
            disabled={actions.busy}
            onPress={() => void actions.pickFromLibrary()}
            style={styles.flex}
          />
        </View>
      ) : (
        <AppText variant="caption" color="textMuted">
          You have {PHOTO_LIMIT} photos, the most you can have. Delete one to add another.
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  inline: { gap: spacing.sm, alignItems: 'flex-start' },
  panel: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  note: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
});
