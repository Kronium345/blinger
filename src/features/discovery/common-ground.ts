import { type DiscoveryProfile, type MyProfile, type RelationshipGoal } from '@/api';

/**
 * Common Ground (AGENTS.md › Product differentiation): explains overlap using only
 * what both members chose to disclose — interests and relationship goals. It never
 * scores or ranks people, and never uses ethnicity, hair colour or appearance.
 */
export type CommonGround = {
  sharedInterests: string[];
  sharedGoals: RelationshipGoal[];
  /** One plain-language sentence, or null when there is no overlap to explain. */
  summary: string | null;
};

const norm = (s: string) => s.trim().toLowerCase();

/** How each goal reads after "You both …". */
const GOAL_PHRASES: Record<RelationshipGoal, string> = {
  'long-term': 'want something long-term',
  'something-casual': 'want something casual',
  'new-friends': 'are open to new friends',
  'figuring-it-out': 'are still figuring it out',
};

export function joinList(items: string[]) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function findCommonGround(me: Pick<MyProfile, 'interests' | 'goals'>, other: Pick<DiscoveryProfile, 'interests' | 'goals'>): CommonGround {
  const mine = new Set(me.interests.map(norm));
  const sharedInterests = other.interests.filter((interest) => mine.has(norm(interest)));
  const sharedGoals = other.goals.filter((goal) => me.goals.includes(goal));

  const parts: string[] = [];
  if (sharedGoals.length) parts.push(GOAL_PHRASES[sharedGoals[0]]);
  if (sharedInterests.length) parts.push(`are into ${joinList(sharedInterests.slice(0, 3).map((i) => i.toLowerCase()))}`);

  return {
    sharedInterests,
    sharedGoals,
    summary: parts.length ? `You both ${parts.join(' and ')}.` : null,
  };
}
