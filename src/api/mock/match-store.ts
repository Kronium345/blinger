import {
  ApiError,
  ICEBREAKER_ANSWER_MAX,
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
};

/** A seeded match: fictional, already answered on their side, so the reveal can be tried. */
export type SeedMatch = { userId: string; otherId: string; theirAnswer: string | null; matchedAt: string };

function promptFor(matchId: string) {
  let h = 0;
  for (const c of matchId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return MOCK_ICEBREAKERS[h % MOCK_ICEBREAKERS.length] ?? MOCK_ICEBREAKERS[0]!;
}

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

  for (const s of seed) {
    const matchId = `match-${s.userId}-${s.otherId}`;
    of(s.userId).push({
      matchId,
      otherId: s.otherId,
      matchedAt: new Date(s.matchedAt),
      promptId: promptFor(matchId).id,
      mine: null,
      theirs: s.theirAnswer,
      ended: false,
    });
  }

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
      of(userId).push({ matchId, otherId, matchedAt: now(), promptId: promptFor(matchId).id, mine: null, theirs: null, ended: false });
      return matchId;
    },

    /** Ids this member is matched with (seeded matches are already "liked"). */
    matchedIds(userId: string): string[] {
      return of(userId).map((m) => m.otherId);
    },

    list(userId: string, cursor: string | null | undefined, isHidden: (otherId: string) => boolean): Page<MatchSummary> {
      const all = active(userId, isHidden).sort((a, b) => b.matchedAt.getTime() - a.matchedAt.getTime());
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
      m.ended = true;
      m.mine = null;
      m.theirs = null;
    },

    /** Block or report: the pair's match ends and its answers go. */
    endWith(userId: string, otherId: string) {
      for (const m of of(userId)) {
        if (m.otherId === otherId && !m.ended) {
          m.ended = true;
          m.mine = null;
          m.theirs = null;
        }
      }
    },
  };
}

export type MatchStore = ReturnType<typeof createMatchStore>;
