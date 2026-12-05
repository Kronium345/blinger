/**
 * Data contracts shared by the mock and HTTP implementations. They mirror the planned
 * api-blinger REST resources (AGENTS.md › REST sketch) so the mock can be swapped out
 * without touching screens. Discovery types never carry DOB, exact location or any
 * self-identification data: those stay server-side with restricted access.
 */

export type AuthProvider = 'apple' | 'google' | 'email' | 'demo';
/** Providers that return an ID token for POST /auth/:provider. */
export type TokenProvider = 'apple' | 'google';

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
  /**
   * Email sessions only: the address signed in with, kept in SecureStore with the session so the
   * app can send a fresh code (account deletion needs a recent sign-in). Never shown to others.
   */
  email?: string;
};

/** A 6-digit code (confirming a sign-up, resetting a password). */
export const EMAIL_CODE_LENGTH = 6;
/** Password length, as api-blinger checks it. Nothing else is required; passwords are never trimmed. */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

export type RelationshipGoal = 'long-term' | 'something-casual' | 'new-friends' | 'figuring-it-out';

/** Man or Woman only (owner's decision 2026-12-05). Shown on profiles. */
export type Gender = 'man' | 'woman';
/** Who a member wants to see. Private: only its owner ever receives it (it can reveal orientation). */
export type ShowMe = 'men' | 'women' | 'everyone';

export const GENDER_LABELS: Record<Gender, string> = { man: 'Man', woman: 'Woman' };
export const SHOW_ME_LABELS: Record<ShowMe, string> = { men: 'Men', women: 'Women', everyone: 'Everyone' };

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

/**
 * A member's photo. URLs are signed for the viewer and expire after about an hour, so refetch the
 * profile when one fails to load. Fixtures have no photos and use `illustration` instead.
 */
export type PhotoRef = {
  id: string;
  /** Full size, at most 1600 px. */
  url: string;
  /** 400 px square, for lists and the grid. */
  thumbUrl: string;
  alt: string;
};

/**
 * Faces api-blinger counted at upload, for the main photo rule only: `solo` (or `unchecked`, from
 * before the check) can be photo 1; `none` and `multiple` only photos 2–6. Owner-only.
 */
export type FaceCheck = 'solo' | 'none' | 'multiple' | 'unchecked';

/** The owner's own view of a photo (GET /profiles/me/photos). */
export type MyPhoto = PhotoRef & {
  /** `pending` is only visible to you (for when review exists). */
  status: 'visible' | 'pending';
  faceCheck: FaceCheck;
  width: number;
  height: number;
};

export const PHOTO_LIMIT = 6;

/** Whether a photo may be photo 1 (the server's rule; it checks again). */
export const canBeMainPhoto = (photo: Pick<MyPhoto, 'faceCheck'>) => photo.faceCheck === 'solo' || photo.faceCheck === 'unchecked';

/** What a 422 MAIN_PHOTO_FACE found, or null for any other error. */
export function mainPhotoFaceFound(error: unknown): 'none' | 'multiple' | null {
  if (!(error instanceof ApiError) || error.code !== 'MAIN_PHOTO_FACE') return null;
  const found = (error.details as { found?: unknown } | undefined)?.found;
  return found === 'multiple' ? 'multiple' : 'none';
}

/** A local image file ready to upload (already JPEG and resized on the device). */
export type PhotoFile = { uri: string; name: string; type: 'image/jpeg' };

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
  /** null for profiles from before gender was asked. `showMe` is never part of this view. */
  gender?: Gender | null;
  interests: string[];
  prompt?: ProfilePrompt;
  photos: PhotoRef[];
  illustration?: Illustration;
  /** True for clearly labelled fictional demo data. */
  isFixture: boolean;
};

/** The signed-in member's own full profile (GET /profiles/me). Only its owner ever receives `birthDate`. */
export type MyProfile = {
  id: string;
  displayName: string;
  /** YYYY-MM-DD; locked after onboarding. */
  birthDate: string | null;
  age: number;
  areaId: string | null;
  areaLabel: string;
  bio: string;
  goals: RelationshipGoal[];
  /** null on profiles from before plan 10: the app then asks for it before Discover. */
  gender: Gender | null;
  /** Private: only the owner sees it. */
  showMe: ShowMe | null;
  /** From the curated list. */
  interests: string[];
  /** The member's own tags (up to 3). */
  customInterests: string[];
  prompt: { questionId: string | null; question: string; answer: string } | null;
  /** Latest Terms version accepted. */
  agreementVersion: string | null;
};

/** PUT /profiles/me. Creating needs `birthDate` and `acceptAgreementVersion`; afterwards DOB is locked. */
export type ProfileInput = {
  displayName: string;
  birthDate?: string;
  areaId: string;
  goals: RelationshipGoal[];
  gender: Gender;
  showMe: ShowMe;
  interests: string[];
  customInterests: string[];
  bio: string;
  prompt: { questionId: string; answer: string } | null;
  acceptAgreementVersion?: string;
};

/** A UK town or city centre. The nearest is worked out on the device; only the id is sent. */
export type Area = { id: string; label: string; lat: number; lon: number };

export type ProfileLimits = {
  minimumAge: number;
  displayName: { min: number; max: number };
  bio: { max: number };
  promptAnswer: { max: number };
  goals: { min: number; max: number };
  interests: { min: number; max: number };
  customInterests: { max: number; minLength: number; maxLength: number };
};

/** GET /profiles/options: every choice onboarding offers. The app never hard-codes these. */
export type ProfileOptions = {
  areas: Area[];
  interestGroups: { id: string; label: string; interests: string[] }[];
  goals: RelationshipGoal[];
  genders: { id: Gender; label: string }[];
  showMe: { id: ShowMe; label: string }[];
  promptQuestions: { id: string; question: string }[];
  agreementVersion: string;
  limits: ProfileLimits;
};

/**
 * Optional self-identification. Special category data: held only under explicit consent, never
 * shown on a profile and never used for discovery, matching, AI, analytics or notifications.
 */
export type IdentityOption = 'black' | 'redhead';

export const IDENTITY_LABELS: Record<IdentityOption, string> = { black: 'Black', redhead: 'Redhead' };

export type SelfIdentification = {
  answer: { identities: IdentityOption[]; updatedAt: string } | null;
  options: IdentityOption[];
  /** Send back when saving; 409 CONSENT_OUTDATED if the explanation has changed. */
  consentVersion: string;
};

export type ConsentRecord = {
  id: string;
  purpose: 'self-identification';
  version: string;
  grantedAt: string;
  withdrawnAt: string | null;
};

export type Page<T> = {
  items: T[];
  nextCursor: string | null;
};

export type SwipeDecision = 'like' | 'pass';

export type DecisionResult = {
  matched: boolean;
  matchId: string | null;
};

/** Break the Ice status in the matches list, from the viewer's side. */
export type IcebreakerStatus = 'your_turn' | 'waiting' | 'revealed';

/** GET /matches item: an active match. Nothing beyond the normal profile view is revealed by matching. */
export type MatchSummary = {
  matchId: string;
  matchedAt: string;
  profile: DiscoveryProfile;
  icebreaker: { status: IcebreakerStatus };
  /** Preview of the latest message (up to 120 characters), or null before anyone has written. */
  lastMessage: LastMessage | null;
  /** The latest message is from them and you haven't opened the chat since. Only ever about you. */
  unread: boolean;
};

export type LastMessage = { body: string; fromMe: boolean; sentAt: string };

/** One chat message. `clientId` comes back only on your own messages. */
export type ChatMessage = {
  id: string;
  from: 'me' | 'them';
  body: string;
  sentAt: string;
  clientId?: string;
};

/** Longest chat message (server-enforced, after trimming). */
export const MESSAGE_MAX = 1000;

/** Polling cursor for `messages({ after })`, built from the newest message the app has. */
export const messageCursor = (m: Pick<ChatMessage, 'id' | 'sentAt'>) => `${Date.parse(m.sentAt)}-${m.id}`;

/** Break the Ice for one match. `theirAnswer` is non-null only once both members have answered. */
export type Icebreaker = {
  promptId: string;
  question: string;
  myAnswer: string | null;
  theyAnswered: boolean;
  theirAnswer: string | null;
};

/** GET /matches/:matchId */
export type MatchDetail = {
  matchId: string;
  matchedAt: string;
  profile: DiscoveryProfile;
  icebreaker: Icebreaker;
};

/** Longest Break the Ice answer (server-enforced, after trimming). */
export const ICEBREAKER_ANSWER_MAX = 300;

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
  /** A chat message from the reported member; it and up to 10 before it are kept with the report. */
  messageId?: string;
};

/** Consistent error shape for both implementations. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string = 'unknown',
    /** Server `error.details`, e.g. `{ feature, window, limit, resetAt }` for QUOTA_EXCEEDED. */
    readonly details?: unknown,
    /** Seconds, from Retry-After. */
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Details of a 429 QUOTA_EXCEEDED. `feature` is "ai" for Spark Coach. */
export type QuotaDetails = { feature: 'likes' | 'undo' | 'ai'; window: 'daily' | 'monthly'; limit: number; resetAt: string };

export function quotaDetails(error: unknown): QuotaDetails | null {
  if (!(error instanceof ApiError) || error.code !== 'QUOTA_EXCEEDED') return null;
  const d = error.details as Partial<QuotaDetails> | undefined;
  return d && d.feature && d.window ? (d as QuotaDetails) : null;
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
 * api-blinger's subscription states. "Cancelled but still paid up" is `active` with `willRenew: false`.
 * When the server can't confirm the plan it answers 503 PREMIUM_STATE_UNAVAILABLE instead of a state.
 */
export type SubscriptionState = 'never_subscribed' | 'active' | 'grace_period' | 'billing_issue' | 'expired';

/** Convenience features Plus adds. Safety, chat, matching and privacy are never gated. */
export type Capabilities = {
  incomingLikesList: boolean;
  undoLastPass: boolean;
  expandedCuratedQueue: boolean;
  aiDatePlanner: boolean;
  sparkCoach: boolean;
};

/** A plan's allowance per UTC window; a missing window means none applies. */
export type WindowLimits = { daily?: number; monthly?: number };

export type PlanEntry = {
  limits: { likes: WindowLimits; undo: WindowLimits; sparkCoach: WindowLimits };
  capabilities: Capabilities;
};

/** Both plans, from the server's plan configuration, so the paywall never hard-codes numbers. */
export type PlanCatalog = { planVersion: string; free: PlanEntry; plus: PlanEntry };

/** GET /subscriptions/me */
export type Subscription = {
  plan: PlanId;
  state: SubscriptionState;
  activeEntitlements: string[];
  /** ISO; null when free or never subscribed. */
  expiresAt: string | null;
  /** null when the store does not say. */
  willRenew: boolean | null;
  /** When the server last confirmed this with RevenueCat. */
  lastVerifiedAt: string | null;
  /** True when served from an earlier verified snapshot during a RevenueCat outage. */
  stale: boolean;
  capabilities: Capabilities;
  catalog: PlanCatalog;
};

export type Meter = {
  limit: number;
  used: number;
  remaining: number;
  /** ISO time the meter resets (UTC day or UTC calendar month). */
  resetAt: string;
};

/** GET /usage/me. Passes are never metered. */
export type Usage = {
  planVersion: string;
  plan: PlanId;
  premiumState: SubscriptionState | 'unknown';
  passesMetered: false;
  quotas: {
    likes: { daily: Meter };
    /** Limit 0 on Free. */
    undo: { daily: Meter };
    /** One shared allowance for every Spark Coach tool; Plus also has a daily cap. */
    sparkCoach: { monthly: Meter; daily?: Meter };
  };
  capabilities: Capabilities;
};

/** GET /likes/received. Free members get the honest count only. */
export type ReceivedLikes = {
  count: number;
  /** null when the plan does not include incoming likes. */
  profiles: DiscoveryProfile[] | null;
};

export type CoachTone = 'warm' | 'playful' | 'thoughtful' | 'direct';

export type ProfileCoachInput = { bio: string; interests: string[]; tone: CoachTone };
/** The two Conversation Coach modes; the server only sees the text, so the mode goes into `context`. */
export type ConversationKind = 'opener' | 'reply';
const REPLY_PREFIX = 'They wrote: ';
/** Builds the `context` the server receives; replies are prefixed so the model knows what to answer. */
export const conversationContext = (kind: ConversationKind, text: string) =>
  kind === 'reply' ? `${REPLY_PREFIX}${text.trim()}` : text.trim();
export const isReplyContext = (context: string) => context.startsWith(REPLY_PREFIX);

/** Budget chips in Date Studio, sent as an upper amount per person in GBP. */
export type DateBudget = 'under-15' | '15-30' | '30-60' | '60-plus';
export const DATE_BUDGET_GBP: Record<DateBudget, number> = { 'under-15': 15, '15-30': 30, '30-60': 60, '60-plus': 100 };

export type ConversationCoachInput = { context: string; sharedInterests: string[] };
export type DatePlannerInput = {
  area: string;
  budgetPerPerson: { amount: number; currency: 'GBP' | 'EUR' };
  interests: string[];
  accessibilityNeeds?: string;
};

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
