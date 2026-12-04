/**
 * Data contracts shared by the mock and HTTP implementations. They mirror the planned
 * api-blinger REST resources (AGENTS.md › REST sketch) so the mock can be swapped out
 * without touching screens. Discovery types never carry DOB, exact location or any
 * self-identification data: those stay server-side with restricted access.
 */

export type AuthProvider = 'apple' | 'google' | 'demo';

export type AuthSession = {
  /** Short-lived access token; sent as a Bearer token. */
  accessToken: string;
  /** Rotating refresh token, stored only in SecureStore. */
  refreshToken: string;
  /** ISO timestamp the access token expires. */
  expiresAt: string;
  userId: string;
  provider: AuthProvider;
  /** True for the local demo session, which talks to the mock API only. */
  isDemo: boolean;
};

export type RelationshipGoal = 'long-term' | 'something-casual' | 'new-friends' | 'figuring-it-out';

export const GOAL_LABELS: Record<RelationshipGoal, string> = {
  'long-term': 'Long-term partner',
  'something-casual': 'Something casual',
  'new-friends': 'New friends',
  'figuring-it-out': 'Still figuring it out',
};

export type ProfilePrompt = {
  question: string;
  answer: string;
};

/** An approved, moderated photo. Fixtures use `illustration` instead. */
export type PhotoRef = {
  id: string;
  url: string;
  alt: string;
};

/** Original abstract artwork for fictional fixtures. Not a likeness of anyone. */
export type Illustration = {
  seed: number;
};

export type DiscoveryProfile = {
  id: string;
  displayName: string;
  /** Age only, computed server-side from DOB; DOB itself is never sent. */
  age: number;
  /** Coarse area, e.g. "South London". Never coordinates. */
  areaLabel: string;
  bio: string;
  goals: RelationshipGoal[];
  interests: string[];
  prompt?: ProfilePrompt;
  photos: PhotoRef[];
  illustration?: Illustration;
  /** True for clearly labelled fictional demo data. */
  isFixture: boolean;
};

/** The signed-in member's own profile, as far as discovery needs it. */
export type MyProfile = {
  id: string;
  displayName: string;
  goals: RelationshipGoal[];
  interests: string[];
};

export type Page<T> = {
  items: T[];
  nextCursor: string | null;
};

export type SwipeDecision = 'like' | 'pass';

export type DecisionResult = {
  matched: boolean;
  matchId?: string;
};

export type ReportReason =
  | 'fake-profile'
  | 'harassment'
  | 'inappropriate-content'
  | 'underage'
  | 'scam'
  | 'other';

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  'fake-profile': 'Fake profile or impersonation',
  harassment: 'Harassment or hate',
  'inappropriate-content': 'Inappropriate or explicit content',
  underage: 'May be under 18',
  scam: 'Scam or asking for money',
  other: 'Something else',
};

export type ReportInput = {
  targetId: string;
  reason: ReportReason;
  details?: string;
};

/** Consistent error shape for both implementations. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string = 'unknown',
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
