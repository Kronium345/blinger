import {
  ApiError,
  ICEBREAKER_ANSWER_MAX,
  MESSAGE_MAX,
  type ChatMessage,
  type DiscoveryProfile,
  type Icebreaker,
  type MatchDetail,
  type MatchSummary,
  type Page,
} from '../types';

/** A few of the server's Break the Ice questions (ids match api-blinger's ICEBREAKER_PROMPTS). */
export const MOCK_ICEBREAKERS: readonly { id: string; question: string }[] = [
  { id: 'made-your-week', question: 'What’s a small thing that made your week?' },
  { id: 'perfect-sunday', question: 'Describe your perfect lazy Sunday.' },
  { id: 'comfort-food', question: 'What’s your go-to comfort food?' },
  { id: 'hidden-gem', question: 'Name a hidden gem in your area.' },
  { id: 'song-on-repeat', question: 'What song have you had on repeat lately?' },
  { id: 'good-day', question: 'What does a really good day look like for you?' },
];

const PAGE = 30;
const MESSAGES_PAGE = 50;
const IN_A_ROW = 10;
const PREVIEW_MAX = 120;
// Chat is looser than profile text, as on the server: links are refused, contact details allowed.
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|co|uk|net|org|io|me|app|ly|gg|tv|link|xyz|info|biz|page)\b)/i;
/** The one canned line a fictional member sends back, once per match, so the demo shows a reply arriving. */
export const MOCK_REPLY = 'Ha, I love that. What are you up to this weekend?';
const REPLY_AFTER_MS = 3000;
// Same check shape as the server: no links, handles or phone numbers.
const CONTACT_INFO = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|co\.uk|net|org|io|me)\b|@[a-z0-9_.]{2,}|(\+?\d[\d\s-]{8,}\d))/i;

type MockMatch = {
  matchId: string;
  otherId: string;
  matchedAt: Date;
  promptId: string;
  mine: string | null;
  theirs: string | null;
  ended: boolean;
  messages: StoredMessage[];
  readAt: Date | null;
  lastActivityAt: Date;
  /** The canned reply, due at this time; null once sent (or never, after it has been sent). */
  replyDueAt: Date | null;
  replied: boolean;
};
type StoredMessage = { id: string; senderId: string; body: string; sentAt: Date; clientId: string };

/** A seeded match: fictional, already answered on their side, so the reveal can be tried. */
export type SeedMatch = {
  userId: string;
  otherId: string;
  theirAnswer: string | null;
  matchedAt: string;
  /** Fictional opening messages from them; those after `readUntil` start unread. */
  messages?: { body: string; sentAt: string }[];
  readUntil?: string;
};

function promptFor(matchId: string) {
  let h = 0;
  for (const c of matchId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return MOCK_ICEBREAKERS[h % MOCK_ICEBREAKERS.length] ?? MOCK_ICEBREAKERS[0]!;
}

const lastMessageOf = (userId: string, m: { messages: StoredMessage[] }) => {
  const last = m.messages.at(-1);
  if (!last) return null;
  const flat = last.body.replace(/\s+/g, ' ');
  return {
    body: flat.length > PREVIEW_MAX ? `${flat.slice(0, PREVIEW_MAX - 1)}…` : flat,
    fromMe: last.senderId === userId,
    sentAt: last.sentAt.toISOString(),
  };
};

const gone = () => new ApiError('This match is no longer available.', 404, 'NOT_FOUND');

/**
 * In-memory matches for the mock API, with the server's rules: one match per pair, answers
 * revealed only when both have answered and never edited, unmatch/block end the match and
 * delete the answers. Fixture members never answer on their own.
 */
export function createMatchStore({
  profiles,
  seed = [],
  now = () => new Date(),
}: {
  profiles: DiscoveryProfile[];
  seed?: SeedMatch[];
  now?: () => Date;
}) {
  const byUser = new Map<string, MockMatch[]>();
  const of = (userId: string) => {
    if (!byUser.has(userId)) byUser.set(userId, []);
    return byUser.get(userId)!;
  };
  const profileOf = (id: string) => profiles.find((p) => p.id === id);

  let seq = 0;
  const nextId = () => `m${(++seq).toString(16).padStart(8, '0')}`;

  for (const s of seed) {
    const matchId = `match-${s.userId}-${s.otherId}`;
    const messages = (s.messages ?? []).map((m, i) => ({
      id: nextId(),
      senderId: s.otherId,
      body: m.body,
      sentAt: new Date(m.sentAt),
      clientId: `seed-${i}`,
    }));
    of(s.userId).push({
      matchId,
      otherId: s.otherId,
      matchedAt: new Date(s.matchedAt),
      promptId: promptFor(matchId).id,
      mine: null,
      theirs: s.theirAnswer,
      ended: false,
      messages,
      readAt: s.readUntil ? new Date(s.readUntil) : null,
      lastActivityAt: messages.at(-1)?.sentAt ?? new Date(s.matchedAt),
      replyDueAt: null,
      replied: false,
    });
  }

  /** Delivers a canned reply once it's due (no timers: it appears on the next read or poll). */
  const deliverDue = (m: MockMatch) => {
    if (m.replyDueAt && now().getTime() >= m.replyDueAt.getTime()) {
      const sentAt = new Date(Math.max(m.replyDueAt.getTime(), (m.messages.at(-1)?.sentAt.getTime() ?? 0) + 1));
      m.messages.push({ id: nextId(), senderId: m.otherId, body: MOCK_REPLY, sentAt, clientId: 'mock-reply' });
      m.lastActivityAt = sentAt;
      m.replyDueAt = null;
    }
  };
  const isUnread = (m: MockMatch) => {
    const last = m.messages.at(-1);
    return !!last && last.senderId === m.otherId && (!m.readAt || m.readAt.getTime() < last.sentAt.getTime());
  };
  const view = (userId: string, msg: StoredMessage): ChatMessage => ({
    id: msg.id,
    from: msg.senderId === userId ? 'me' : 'them',
    body: msg.body,
    sentAt: msg.sentAt.toISOString(),
    ...(msg.senderId === userId ? { clientId: msg.clientId } : {}),
  });
  const parseCursor = (cursor: string) => {
    const dash = cursor.indexOf('-');
    return { at: Number(cursor.slice(0, dash)), id: cursor.slice(dash + 1) };
  };
  const compare = (msg: StoredMessage, c: { at: number; id: string }) => msg.sentAt.getTime() - c.at || (msg.id < c.id ? -1 : msg.id > c.id ? 1 : 0);
  const clear = (m: MockMatch) => {
    m.ended = true;
    m.mine = null;
    m.theirs = null;
    m.messages = [];
    m.replyDueAt = null;
  };

  const active = (userId: string, isHidden: (otherId: string) => boolean) =>
    of(userId).filter((m) => !m.ended && !isHidden(m.otherId) && profileOf(m.otherId));

  const find = (userId: string, matchId: string, isHidden: (otherId: string) => boolean) => {
    const m = active(userId, isHidden).find((x) => x.matchId === matchId);
    if (!m) throw gone();
    return m;
  };

  const icebreaker = (m: MockMatch): Icebreaker => ({
    promptId: m.promptId,
    question: MOCK_ICEBREAKERS.find((p) => p.id === m.promptId)?.question ?? '',
    myAnswer: m.mine,
    theyAnswered: m.theirs !== null,
    theirAnswer: m.mine !== null ? m.theirs : null,
  });

  return {
    /** Called on a mutual like; returns the existing match if there is one. */
    create(userId: string, otherId: string): string {
      const existing = of(userId).find((m) => m.otherId === otherId && !m.ended);
      if (existing) return existing.matchId;
      const matchId = `match-${userId}-${otherId}`;
      of(userId).push({
        matchId,
        otherId,
        matchedAt: now(),
        promptId: promptFor(matchId).id,
        mine: null,
        theirs: null,
        ended: false,
        messages: [],
        readAt: null,
        lastActivityAt: now(),
        replyDueAt: null,
        replied: false,
      });
      return matchId;
    },

    /** Ids this member is matched with (seeded matches are already "liked"). */
    matchedIds(userId: string): string[] {
      return of(userId).map((m) => m.otherId);
    },

    list(userId: string, cursor: string | null | undefined, isHidden: (otherId: string) => boolean): Page<MatchSummary> {
      const all = active(userId, isHidden);
      all.forEach(deliverDue);
      all.sort((a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime());
      const start = cursor
        ? Math.max(
            0,
            all.findIndex((m) => m.matchId === cursor),
          )
        : 0;
      const page = all.slice(start, start + PAGE);
      return {
        items: page.map((m) => ({
          matchId: m.matchId,
          matchedAt: m.matchedAt.toISOString(),
          profile: profileOf(m.otherId)!,
          icebreaker: { status: m.mine && m.theirs ? 'revealed' : m.mine ? 'waiting' : 'your_turn' },
          lastMessage: lastMessageOf(userId, m),
          unread: isUnread(m),
        })),
        nextCursor: all[start + PAGE]?.matchId ?? null,
      };
    },

    get(userId: string, matchId: string, isHidden: (otherId: string) => boolean): MatchDetail {
      const m = find(userId, matchId, isHidden);
      return { matchId: m.matchId, matchedAt: m.matchedAt.toISOString(), profile: profileOf(m.otherId)!, icebreaker: icebreaker(m) };
    },

    answer(userId: string, matchId: string, raw: string, isHidden: (otherId: string) => boolean): Icebreaker {
      const answer = raw.trim();
      if (answer.length < 1 || answer.length > ICEBREAKER_ANSWER_MAX) {
        throw new ApiError('Answers are 1–300 characters.', 400, 'VALIDATION_ERROR', { field: 'answer' });
      }
      if (CONTACT_INFO.test(answer)) {
        throw new ApiError('Please remove links, contact details or words that are not allowed on Blinger.', 400, 'INVALID_TEXT', {
          field: 'answer',
        });
      }
      const m = find(userId, matchId, isHidden);
      if (m.mine !== null && m.mine !== answer) {
        throw new ApiError('You have already answered this question.', 409, 'ALREADY_ANSWERED');
      }
      m.mine = answer;
      return icebreaker(m);
    },

    unmatch(userId: string, matchId: string) {
      const m = of(userId).find((x) => x.matchId === matchId);
      if (!m) throw gone();
      clear(m);
    },

    messages(
      userId: string,
      matchId: string,
      page: { before?: string | null; after?: string | null },
      isHidden: (otherId: string) => boolean,
    ): Page<ChatMessage> {
      const m = find(userId, matchId, isHidden);
      deliverDue(m);
      const newestFirst = [...m.messages].reverse();
      let items: StoredMessage[];
      let nextCursor: string | null = null;
      if (page.after) {
        const c = parseCursor(page.after);
        items = newestFirst.filter((msg) => compare(msg, c) > 0).slice(-MESSAGES_PAGE);
      } else {
        const c = page.before ? parseCursor(page.before) : null;
        const older = c ? newestFirst.filter((msg) => compare(msg, c) < 0) : newestFirst;
        items = older.slice(0, MESSAGES_PAGE);
        const oldest = items.at(-1);
        if (older.length > MESSAGES_PAGE && oldest) nextCursor = `${oldest.sentAt.getTime()}-${oldest.id}`;
      }
      if (isUnread(m)) m.readAt = now();
      return { items: items.map((msg) => view(userId, msg)), nextCursor };
    },

    send(userId: string, matchId: string, raw: string, clientId: string, isHidden: (otherId: string) => boolean): ChatMessage {
      const body = raw.trim();
      if (body.length < 1 || body.length > MESSAGE_MAX) {
        throw new ApiError('Messages are 1–1000 characters.', 400, 'VALIDATION_ERROR', { field: 'body' });
      }
      if (LINK.test(body)) {
        throw new ApiError('Please remove links or words that are not allowed on Blinger.', 400, 'INVALID_TEXT', { field: 'body' });
      }
      const m = find(userId, matchId, isHidden);
      deliverDue(m);
      const existing = m.messages.find((msg) => msg.senderId === userId && msg.clientId === clientId);
      if (existing) return view(userId, existing);
      const lastTheirs = m.messages.findLastIndex((msg) => msg.senderId === m.otherId);
      if (m.messages.slice(lastTheirs + 1).filter((msg) => msg.senderId === userId).length >= IN_A_ROW) {
        throw new ApiError('Wait for a reply before sending more messages.', 429, 'MESSAGE_LIMIT', undefined, 60);
      }
      const sentAt = new Date(Math.max(now().getTime(), (m.messages.at(-1)?.sentAt.getTime() ?? 0) + 1));
      const msg = { id: nextId(), senderId: userId, body, sentAt, clientId };
      m.messages.push(msg);
      m.lastActivityAt = sentAt;
      if (!m.replied) {
        m.replied = true;
        m.replyDueAt = new Date(sentAt.getTime() + REPLY_AFTER_MS);
      }
      return view(userId, msg);
    },

    unreadCount(userId: string, isHidden: (otherId: string) => boolean): number {
      const all = active(userId, isHidden);
      all.forEach(deliverDue);
      return all.filter(isUnread).length;
    },

    /** Block or report: the pair's match ends and its answers go. */
    endWith(userId: string, otherId: string) {
      for (const m of of(userId)) {
        if (m.otherId === otherId && !m.ended) clear(m);
      }
    },
  };
}

export type MatchStore = ReturnType<typeof createMatchStore>;
