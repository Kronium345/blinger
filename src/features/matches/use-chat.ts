import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { ApiError, messageCursor, type ChatMessage } from '@/api';
import { useSession } from '@/features/auth/session-provider';

import { mergeMessages, newClientId, visiblePending, type ChatCache, type PendingMessage } from './chat-logic';
import { matchKeys } from './match-keys';

/** Polling interval for an open chat (foreground and on screen only). */
export const CHAT_POLL_MS = 4000;

export type SendProblem = { kind: 'invalid' } | { kind: 'limit' } | null;

/**
 * One conversation: the first load, then every 4 s only newer messages (`after`), merged into one
 * in-memory cache. Sends are optimistic and retried with the same clientId, so nothing sends twice.
 * Messages are never written to device storage.
 */
export function useChat(matchId: string, name: string, onRefused: (text: string) => void) {
  const { api, session } = useSession();
  const userId = session?.userId ?? 'signed-out';
  const queryClient = useQueryClient();
  const key = useMemo(() => matchKeys.messages(userId, matchId), [userId, matchId]);
  const [focused, setFocused] = useState(true);
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [problem, setProblem] = useState<SendProblem>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const loaded = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const refreshCounts = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: matchKeys.unread(userId) });
    queryClient.invalidateQueries({ queryKey: matchKeys.list(userId) });
  }, [queryClient, userId]);

  const chat = useQuery({
    queryKey: key,
    queryFn: async (): Promise<ChatCache> => {
      const current = queryClient.getQueryData<ChatCache>(key);
      const newest = current?.items[0];
      if (!current || !newest) {
        const page = await api.matches.messages(matchId);
        return { items: page.items, olderCursor: page.nextCursor };
      }
      const page = await api.matches.messages(matchId, { after: messageCursor(newest) });
      const incoming = page.items.filter((m) => m.from === 'them');
      if (incoming.length > 0) {
        AccessibilityInfo.announceForAccessibility(
          incoming.length === 1 ? `New message from ${name}: ${incoming[0]!.body}` : `${incoming.length} new messages from ${name}`,
        );
        refreshCounts();
      }
      return { ...current, items: mergeMessages(current.items, page.items) };
    },
    refetchInterval: focused ? CHAT_POLL_MS : false,
    staleTime: 0,
    gcTime: 5 * 60_000,
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  });

  // Opening the chat marks it read on the server: refresh the list and the badge once it has loaded.
  useEffect(() => {
    if (chat.isSuccess && !loaded.current) {
      loaded.current = true;
      refreshCounts();
    }
  }, [chat.isSuccess, refreshCounts]);

  const add = useCallback(
    (message: ChatMessage) =>
      queryClient.setQueryData<ChatCache>(key, (old) => ({
        items: mergeMessages(old?.items ?? [], [message]),
        olderCursor: old?.olderCursor ?? null,
      })),
    [queryClient, key],
  );

  const send = useMutation({
    mutationFn: (p: PendingMessage) => api.matches.send(matchId, p.body, p.clientId),
    onSuccess: (message, p) => {
      add(message);
      setPending((list) => list.filter((x) => x.clientId !== p.clientId));
      queryClient.invalidateQueries({ queryKey: matchKeys.list(userId) });
    },
    onError: (error, p) => {
      if (error instanceof ApiError && (error.code === 'INVALID_TEXT' || error.code === 'MESSAGE_LIMIT')) {
        // Refused: take the bubble away and hand the text back to the composer.
        setPending((list) => list.filter((x) => x.clientId !== p.clientId));
        setProblem({ kind: error.code === 'INVALID_TEXT' ? 'invalid' : 'limit' });
        onRefused(p.body);
        return;
      }
      if (error instanceof ApiError && error.status === 404) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      setPending((list) => list.map((x) => (x.clientId === p.clientId ? { ...x, status: 'failed' } : x)));
    },
  });

  const submit = (body: string) => {
    setProblem(null);
    const p: PendingMessage = { clientId: newClientId(), body, status: 'sending', createdAt: Date.now() };
    setPending((list) => [p, ...list]);
    send.mutate(p);
  };

  const retry = (clientId: string) => {
    const p = pending.find((x) => x.clientId === clientId);
    if (!p) return;
    const next = { ...p, status: 'sending' as const };
    setPending((list) => list.map((x) => (x.clientId === clientId ? next : x)));
    send.mutate(next);
  };

  const loadOlder = async () => {
    const cursor = chat.data?.olderCursor;
    if (!cursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await api.matches.messages(matchId, { before: cursor });
      queryClient.setQueryData<ChatCache>(key, (old) => ({
        items: mergeMessages(old?.items ?? [], page.items),
        olderCursor: page.nextCursor,
      }));
    } finally {
      setLoadingOlder(false);
    }
  };

  const items = chat.data?.items;
  const shownPending = useMemo(() => visiblePending(pending, items ?? []), [pending, items]);

  return {
    chat,
    items: items ?? [],
    pending: shownPending,
    hasOlder: !!chat.data?.olderCursor,
    loadingOlder,
    loadOlder,
    submit,
    retry,
    problem,
    clearProblem: () => setProblem(null),
  };
}
