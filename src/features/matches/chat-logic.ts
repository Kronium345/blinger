import type { ChatMessage } from '@/api';

/** The open chat's cache: newest first, plus where older history continues (null when it's all here). */
export type ChatCache = { items: ChatMessage[]; olderCursor: string | null };

/** A message being sent from this device: shown straight away, retried with the same clientId. */
export type PendingMessage = { clientId: string; body: string; status: 'sending' | 'failed'; createdAt: number };

const order = (a: ChatMessage, b: ChatMessage) => Date.parse(b.sentAt) - Date.parse(a.sentAt) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

/** Adds messages to the cache without duplicates, newest first. */
export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  if (incoming.length === 0) return current;
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort(order);
}

/** Pending messages the server already has (same clientId) are dropped, so nothing shows twice. */
export function visiblePending(pending: PendingMessage[], items: ChatMessage[]): PendingMessage[] {
  const sent = new Set(items.filter((m) => m.from === 'me' && m.clientId).map((m) => m.clientId));
  return pending.filter((p) => !sent.has(p.clientId));
}

/** Random id for a message, chosen on the device. Not a secret. */
export function newClientId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** "Today", "Yesterday" or a short date, for the separator above the first message of each day. */
export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (dayKey(d) === dayKey(now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(d) === dayKey(yesterday)) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

/** True when `newer` starts a new day compared with the message just before it (`older`). */
export function startsNewDay(newer: string, older: string | undefined) {
  return !older || dayKey(new Date(newer)) !== dayKey(new Date(older));
}

export const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** Short "when" for the Matches list: a time today, otherwise the day label. */
export function listTimeLabel(iso: string, now = new Date()) {
  const label = dayLabel(iso, now);
  return label === 'Today' ? timeLabel(iso) : label;
}

/** Show the counter only when the message is getting close to the limit. */
export const showCounter = (length: number, max: number) => length >= max - 100;

/** The tab badge: a count, capped. */
export const badgeText = (count: number) => (count <= 0 ? null : count > 9 ? '9+' : String(count));

/** Ends text with exactly one full stop (or its own ! or ?), so spoken labels don't read "..". */
export const sentence = (text: string) => (/[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);
