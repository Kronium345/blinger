/** TanStack Query keys for matches, per account (in-memory only). */
export const matchKeys = {
  all: (userId: string) => ['matches', userId] as const,
  list: (userId: string) => ['matches', userId, 'list'] as const,
  detail: (userId: string, matchId: string) => ['matches', userId, 'detail', matchId] as const,
  messages: (userId: string, matchId: string) => ['matches', userId, 'messages', matchId] as const,
  unread: (userId: string) => ['matches', userId, 'unread'] as const,
};

/**
 * "Maybe later" on Break the Ice: remembered for this app session only, on this device, and never
 * sent anywhere (skipping is never shown to the other member). Cleared when the app restarts.
 */
const later = new Set<string>();
export const icebreakerLater = {
  has: (userId: string, matchId: string) => later.has(`${userId}:${matchId}`),
  set: (userId: string, matchId: string, value: boolean) => {
    if (value) later.add(`${userId}:${matchId}`);
    else later.delete(`${userId}:${matchId}`);
  },
};
