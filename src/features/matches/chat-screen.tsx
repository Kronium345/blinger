import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { HeartCrack, RefreshCw, Send, ShieldCheck, WifiOff } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedKeyboard, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { ApiError, MESSAGE_MAX, type ChatMessage } from '@/api';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { useTabBarClearance } from '@/components/ui/tab-bar-clearance';
import { AppText } from '@/components/ui/text';
import { useSession } from '@/features/auth/session-provider';
import { ProfilePicture } from '@/features/photos/profile-picture';
import { colors, iconSize, radius, spacing, touchTarget, typography } from '@/theme';

import { dayLabel, sentence, showCounter, startsNewDay, timeLabel, type PendingMessage } from './chat-logic';
import { matchKeys } from './match-keys';
import { useChat } from './use-chat';

type Row = { kind: 'sent'; message: ChatMessage } | { kind: 'pending'; message: PendingMessage };

const SAFETY_TIP =
  'Keep chatting on Blinger until you feel sure. Never send money or share financial details. Report anything that feels off.';

/** A text chat with one match. Polls while open; nothing is saved on the device. */
export function ChatScreen() {
  const { matchId, name: nameParam } = useLocalSearchParams<{ matchId: string; name?: string }>();
  const { api, session } = useSession();
  const userId = session?.userId ?? 'signed-out';
  const detail = useQuery({
    queryKey: matchKeys.detail(userId, matchId),
    queryFn: () => api.matches.get(matchId),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  });
  const name = detail.data?.profile.displayName ?? nameParam ?? 'your match';
  const profileId = detail.data?.profile.id;
  const [draft, setDraft] = useState('');
  // A refused message comes back to the composer, so nothing typed is lost.
  const chat = useChat(matchId, name, (text) => setDraft((d) => (d.length === 0 ? text : d)));
  const clearance = useTabBarClearance();

  // Lift the composer above the keyboard: keyboard height minus whatever sits below this screen (tab bar).
  const keyboard = useAnimatedKeyboard();
  const below = useSharedValue(0);
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const { height: windowHeight } = useWindowDimensions();
  const onRootLayout = () => {
    rootRef.current?.measureInWindow((_x, y, _w, h) => below.set(Math.max(0, windowHeight - (y + h))));
  };
  const composerStyle = useAnimatedStyle(() => ({ paddingBottom: Math.max(keyboard.height.get() - below.get(), clearance) }));

  const gone =
    (chat.chat.error instanceof ApiError && chat.chat.error.status === 404) ||
    (detail.error instanceof ApiError && detail.error.status === 404);

  const openProfile = () => router.push({ pathname: '/matches/[matchId]', params: { matchId } });
  const report = (message: ChatMessage) => {
    if (!profileId) return;
    router.push({ pathname: '/safety/[profileId]', params: { profileId, name, messageId: message.id } });
  };

  const header = (
    <Stack.Screen
      options={{
        headerTitle: () => (
          <Pressable
            onPress={openProfile}
            accessibilityRole="button"
            accessibilityLabel={`${name}. View profile`}
            hitSlop={8}
            style={styles.headerTitle}
          >
            {detail.data ? (
              <View style={styles.headerAvatar}>
                <ProfilePicture profile={detail.data.profile} size="thumb" refreshKey={matchKeys.detail(userId, matchId)} decorative />
              </View>
            ) : null}
            <AppText variant="bodyStrong" numberOfLines={1} style={styles.headerName}>
              {name}
            </AppText>
          </Pressable>
        ),
      }}
    />
  );

  if (gone) {
    return (
      <View style={styles.root}>
        {header}
        <EmptyState
          icon={HeartCrack}
          title="This conversation has ended"
          message="They may have unmatched, or one of you blocked the other."
          action={<Button label="Back to matches" variant="outline" onPress={() => router.back()} />}
        />
      </View>
    );
  }

  if (chat.chat.isPending) {
    return (
      <View style={[styles.root, styles.center]}>
        {header}
        <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading messages" />
      </View>
    );
  }

  if (chat.chat.isError && chat.items.length === 0) {
    return (
      <View style={styles.root}>
        {header}
        <EmptyState
          icon={WifiOff}
          title="Can’t load messages"
          message="Check your connection and try again."
          action={<Button label="Try again" variant="outline" icon={RefreshCw} onPress={() => chat.chat.refetch()} />}
        />
      </View>
    );
  }

  const rows: Row[] = [
    ...chat.pending.map((p) => ({ kind: 'pending' as const, message: p })),
    ...chat.items.map((m) => ({ kind: 'sent' as const, message: m })),
  ];
  const trimmed = draft.trim();

  const send = () => {
    if (!trimmed) return;
    chat.submit(trimmed);
    setDraft('');
  };

  return (
    <View ref={rootRef} style={styles.root} onLayout={onRootLayout}>
      {header}
      <FlatList
        inverted
        data={rows}
        keyExtractor={(row) => (row.kind === 'sent' ? row.message.id : `pending-${row.message.clientId}`)}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onEndReached={() => chat.loadOlder()}
        onEndReachedThreshold={0.3}
        renderItem={({ item, index }) => {
          const older = rows[index + 1];
          const at = item.kind === 'sent' ? item.message.sentAt : new Date(item.message.createdAt).toISOString();
          const olderAt = older
            ? older.kind === 'sent'
              ? older.message.sentAt
              : new Date(older.message.createdAt).toISOString()
            : undefined;
          return (
            <View>
              {startsNewDay(at, olderAt) ? (
                <AppText variant="caption" color="textMuted" align="center" style={styles.day} accessibilityRole="header">
                  {dayLabel(at)}
                </AppText>
              ) : null}
              {item.kind === 'sent' ? (
                <Bubble message={item.message} name={name} onReport={report} />
              ) : (
                <PendingBubble message={item.message} onRetry={chat.retry} />
              )}
            </View>
          );
        }}
        ListFooterComponent={
          chat.hasOlder ? (
            chat.loadingOlder ? (
              <ActivityIndicator color={colors.primary} style={styles.older} accessibilityLabel="Loading earlier messages" />
            ) : undefined
          ) : (
            <View style={styles.tip} accessible accessibilityLabel={`Safety tip. ${SAFETY_TIP}`}>
              <ShieldCheck size={iconSize.md} color={colors.like} />
              <AppText variant="caption" style={styles.flex}>
                {SAFETY_TIP}
              </AppText>
            </View>
          )
        }
        ListHeaderComponent={
          rows.length === 0 ? (
            <AppText variant="body" color="textMuted" align="center" style={styles.empty}>
              Say hello to {name}. Break the Ice is on their profile if you want a starting point.
            </AppText>
          ) : undefined
        }
      />

      <Animated.View style={[styles.composer, composerStyle]}>
        {chat.problem ? (
          <AppText variant="caption" color="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">
            {chat.problem.kind === 'invalid'
              ? 'Please remove links or words that aren’t allowed on Blinger.'
              : `Wait for ${name} to reply before sending more.`}
          </AppText>
        ) : null}
        <View style={styles.composerRow}>
          <TextInput
            value={draft}
            onChangeText={(text) => {
              setDraft(text);
              if (chat.problem) chat.clearProblem();
            }}
            placeholder={`Message ${name}`}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={`Message ${name}`}
            multiline
            maxLength={MESSAGE_MAX}
            style={[styles.input, chat.problem?.kind === 'invalid' && styles.inputError]}
          />
          <Pressable
            onPress={send}
            disabled={!trimmed}
            accessibilityRole="button"
            accessibilityLabel="Send"
            accessibilityState={{ disabled: !trimmed }}
            style={({ pressed }) => [styles.send, !trimmed && styles.sendDisabled, pressed && styles.pressed]}
          >
            <Send size={iconSize.md} color={colors.onPrimary} />
          </Pressable>
        </View>
        {showCounter(draft.length, MESSAGE_MAX) ? (
          <AppText variant="caption" color="textMuted" align="right" accessibilityLiveRegion="polite">
            {draft.length} / {MESSAGE_MAX}
          </AppText>
        ) : null}
      </Animated.View>
    </View>
  );
}

/** A message bubble. The sender is in words for screen readers, not only alignment and colour. */
function Bubble({ message, name, onReport }: { message: ChatMessage; name: string; onReport: (m: ChatMessage) => void }) {
  const mine = message.from === 'me';
  const who = mine ? 'You' : name;
  return (
    <Pressable
      onLongPress={mine ? undefined : () => onReport(message)}
      accessible
      accessibilityLabel={`${who}: ${sentence(message.body)} ${timeLabel(message.sentAt)}`}
      accessibilityHint={mine ? undefined : 'Long press or use actions to report this message'}
      accessibilityActions={mine ? undefined : [{ name: 'report', label: 'Report message' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'report') onReport(message);
      }}
      style={[styles.bubble, mine ? styles.mine : styles.theirs]}
    >
      <AppText variant="body" color={mine ? 'onPrimary' : 'text'}>
        {message.body}
      </AppText>
      <AppText variant="caption" color={mine ? 'onPrimary' : 'textMuted'} align="right">
        {timeLabel(message.sentAt)}
      </AppText>
    </Pressable>
  );
}

function PendingBubble({ message, onRetry }: { message: PendingMessage; onRetry: (clientId: string) => void }) {
  const failed = message.status === 'failed';
  return (
    <Pressable
      onPress={failed ? () => onRetry(message.clientId) : undefined}
      disabled={!failed}
      accessibilityRole={failed ? 'button' : undefined}
      accessibilityLabel={`You: ${sentence(message.body)} ${failed ? 'Not sent. Tap to retry.' : 'Sending'}`}
      style={[styles.bubble, styles.mine, !failed && styles.sending]}
    >
      <AppText variant="body" color="onPrimary">
        {message.body}
      </AppText>
      <AppText variant="caption" color="onPrimary" align="right">
        {failed ? 'Not sent. Tap to retry.' : 'Sending…'}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  headerTitle: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, maxWidth: 240 },
  headerAvatar: { width: iconSize.xl, height: iconSize.xl, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.surfaceMuted },
  headerName: { flexShrink: 1 },
  list: { paddingHorizontal: spacing.screen, paddingVertical: spacing.md, gap: spacing.xs },
  day: { marginVertical: spacing.sm },
  older: { marginVertical: spacing.md },
  empty: { marginVertical: spacing.xl },
  tip: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    padding: spacing.md,
    marginBottom: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  bubble: { maxWidth: '82%', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.lg, gap: spacing.xxs },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: radius.sm },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: radius.sm },
  sending: { opacity: 0.75 },
  composer: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    gap: spacing.xs,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: {
    ...typography.body,
    flex: 1,
    minHeight: touchTarget,
    maxHeight: 140,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  inputError: { borderColor: colors.danger, borderWidth: 2 },
  send: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  sendDisabled: { opacity: 0.45 },
  pressed: { opacity: 0.85 },
});
