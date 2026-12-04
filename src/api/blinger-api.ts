import type {
  AuthProvider,
  AuthSession,
  CoachResult,
  ConversationCoachInput,
  DatePlannerInput,
  DecisionResult,
  DiscoveryProfile,
  MyProfile,
  Page,
  ProfileCoachInput,
  ReceivedLikes,
  ReportInput,
  Subscription,
  SwipeDecision,
  Usage,
  UserAccount,
} from './types';

/**
 * Everything the app asks of the backend. Two implementations:
 *  - `createMockApi()`  in-memory fictional fixtures, same rules as the server
 *  - `createHttpApi()`  api-blinger (`/api/v1`, `{ data }` envelope)
 *
 * Comments give the REST route under `/api/v1`. The actor always comes from the session on
 * the server; the app never sends its own user ID, plan or purchase state. Contract notes for
 * the server team are in docs/subscription-contract.md.
 */
export interface BlingerApi {
  auth: {
    /** POST /auth/:provider { idToken } — server verifies the provider token (identity provider pending). */
    signInWithProvider(provider: Exclude<AuthProvider, 'demo'>, idToken: string): Promise<AuthSession>;
    /** Local-only demo session for exploring fictional fixtures. No network. */
    startDemoSession(): Promise<AuthSession>;
    /** POST /auth/refresh { refreshToken } */
    refresh(refreshToken: string): Promise<AuthSession>;
    /** POST /auth/logout — revokes the refresh session. */
    signOut(): Promise<void>;
  };
  users: {
    /** GET /users/me — own account incl. the opaque billing UUID used as the RevenueCat app user ID. */
    me(): Promise<UserAccount>;
    /**
     * DELETE /users/me { providerToken } — re-auth with a fresh Apple/Google ID token, then the
     * account is disabled at once and a deletion job removes its data. Revokes all sessions.
     * A store subscription is not cancelled (that happens in the store).
     */
    deleteMe(options?: { providerToken?: string }): Promise<void>;
  };
  me: {
    /** GET /profiles/me */
    getProfile(): Promise<MyProfile>;
  };
  discovery: {
    /** GET /discovery?cursor=&limit= — excludes blocked, passed and liked members. */
    getCandidates(params: { cursor?: string | null; limit?: number }): Promise<Page<DiscoveryProfile>>;
  };
  likes: {
    /**
     * POST /likes { targetId, action } (Idempotency-Key) — a reciprocal like creates one match
     * atomically. Likes count against the daily allowance (429 LIKE_LIMIT); passes never do.
     */
    decide(targetId: string, action: SwipeDecision): Promise<DecisionResult>;
    /** GET /likes/received — Plus: eligible profiles; Free: count only. */
    received(): Promise<ReceivedLikes>;
    /** POST /likes/undo — Plus only (403 PLUS_REQUIRED): restores the last eligible pass. */
    undo(): Promise<{ profile: DiscoveryProfile }>;
  };
  subscriptions: {
    /** GET /subscriptions/me — verified state and capabilities. The only source of "is Plus". */
    get(): Promise<Subscription>;
    /** POST /subscriptions/sync — asks the server to reconcile with RevenueCat now (after purchase/restore). */
    sync(): Promise<Subscription>;
  };
  usage: {
    /** GET /usage/me — limits, used, remaining and reset times. */
    get(): Promise<Usage>;
  };
  ai: {
    /** POST /ai/profile-coach (Idempotency-Key) — 429 AI_QUOTA, 503 AI_UNAVAILABLE. */
    profileCoach(input: ProfileCoachInput): Promise<CoachResult>;
    /** POST /ai/conversation-coach (Idempotency-Key). Never sends anything. */
    conversationCoach(input: ConversationCoachInput): Promise<CoachResult>;
    /** POST /ai/date-planner (Idempotency-Key). Costs are estimates; nothing is booked. */
    datePlanner(input: DatePlannerInput): Promise<CoachResult>;
  };
  safety: {
    /** POST /reports */
    report(input: ReportInput): Promise<void>;
    /** POST /blocks { targetId } — removes both members from each other's discovery. */
    block(targetId: string): Promise<void>;
  };
}
