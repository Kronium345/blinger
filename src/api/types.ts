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

// ---------------------------------------------------------------------------
// Account, membership, usage and Spark Coach (backend spec §9–11).
// The app never decides premium access: it renders what api-blinger returns.
// ---------------------------------------------------------------------------

/** GET /users/me (subset the app needs). */
export type UserAccount = {
  id: string;
  /** Opaque random RevenueCat app user ID. Never the user ID or email. */
  billingId: string;
};

export type PlanId = 'free' | 'plus';

/**
 * Server view of the subscription. `cancelled` = will not renew but still paid up;
 * `grace` / `billing_issue` = the store is retrying payment; `unknown` = the server
 * could not verify (premium fails closed, free features continue).
 */
export type SubscriptionState = 'none' | 'active' | 'cancelled' | 'grace' | 'billing_issue' | 'expired' | 'unknown';

/** What a plan allows. Values are server configuration, never hardcoded in the app. */
export type Capabilities = {
  dailyLikes: number;
  incomingLikes: boolean;
  undoPass: boolean;
  undoPerDay: number;
  curatedDiscovery: boolean;
  enhancedCommonGround: boolean;
  aiMonthly: number;
  /** Per-UTC-day cap on Spark Coach requests, or null for none. */
  aiDaily: number | null;
  aiDatePlanning: boolean;
};

/** GET /subscriptions/me */
export type Subscription = {
  plan: PlanId;
  state: SubscriptionState;
  entitlementIds: string[];
  /** ISO; null when free or never subscribed. */
  expiresAt: string | null;
  /** null when the store does not say. */
  willRenew: boolean | null;
  store: 'app_store' | 'play_store' | 'test_store' | 'promotional' | null;
  /** When the server last confirmed this with RevenueCat. */
  lastVerifiedAt: string | null;
  capabilities: Capabilities;
  /** Both plans' capabilities, so the paywall shows real, server-configured numbers. */
  catalog: Record<PlanId, Capabilities>;
};

export type Meter = {
  limit: number;
  used: number;
  remaining: number;
  /** ISO time the meter resets (UTC day or UTC calendar month). */
  resetAt: string;
};

/** GET /usage/me */
export type Usage = {
  likes: Meter;
  /** null when the plan has no undo. */
  undo: Meter | null;
  /** Spark Coach: one shared allowance for every tool. */
  ai: Meter & { daily: Meter | null };
  /** False when AI is switched off server-side (kill switch, outage). */
  aiAvailable: boolean;
};

/** GET /likes/received. Free members get the honest count only. */
export type ReceivedLikes = {
  count: number;
  /** null when the plan does not include incoming likes. */
  profiles: DiscoveryProfile[] | null;
};

export type CoachTone = 'warm' | 'playful' | 'direct';

export type ProfileCoachInput = { bio: string; interests: string[]; tone: CoachTone };
export type ConversationCoachInput = { context: string; sharedInterests: string[]; kind: 'opener' | 'reply' };
export type DateBudget = 'under-15' | '15-30' | '30-60' | '60-plus';
export type DatePlannerInput = { area: string; budget: DateBudget; interests: string[]; accessibility?: string };

export type CoachSuggestion = {
  id: string;
  text: string;
  /** Why this suggestion, e.g. what changed from the original. */
  note?: string;
  /** Date ideas only: always an estimate, never a quote or booking. */
  estimatedCost?: string;
};

/** Every Spark Coach response. `demo` marks mock output so the UI can say so. */
export type CoachResult = {
  requestId: string;
  suggestions: CoachSuggestion[];
  demo: boolean;
};
