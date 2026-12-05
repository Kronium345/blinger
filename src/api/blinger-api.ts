import type {
  AuthSession,
  TokenProvider,
  CoachResult,
  ConsentRecord,
  ConversationCoachInput,
  IdentityOption,
  DatePlannerInput,
  DecisionResult,
  Icebreaker,
  MatchDetail,
  MatchSummary,
  ChatMessage,
  DiscoveryProfile,
  MyPhoto,
  MyProfile,
  Page,
  PhotoFile,
  ProfileCoachInput,
  ProfileInput,
  ProfileOptions,
  ReceivedLikes,
  ReportInput,
  SelfIdentification,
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
 * the server; the app never sends its own user ID, plan or purchase state. The server contract is
 * api-blinger's OpenAPI document (`/api/v1/openapi.json`, docs at `/api/v1/docs` outside production).
 */
export interface BlingerApi {
  auth: {
    /** POST /auth/:provider { idToken } — the server verifies the Apple/Google ID token and starts a Blinger session. */
    signInWithProvider(provider: TokenProvider, idToken: string): Promise<AuthSession>;
    /**
     * POST /auth/email/signup { email, password } — always resolves the same way: a new address gets a
     * 6-digit code, an existing one an "already registered" email. Nothing is created yet.
     */
    signUp(email: string, password: string): Promise<void>;
    /** POST /auth/email/signup/confirm { email, code } — creates the account. INVALID_CODE, CODE_ATTEMPTS. */
    confirmSignUp(email: string, code: string): Promise<AuthSession>;
    /**
     * POST /auth/email/signin { email, password } — 401 INVALID_CREDENTIALS for a wrong password or an
     * unknown address alike; 429 TOO_MANY_ATTEMPTS after 10 wrong passwords in 15 minutes.
     */
    signInWithPassword(email: string, password: string): Promise<AuthSession>;
    /** POST /auth/email/forgot { email } — always resolves; a reset code only for an existing account. */
    forgotPassword(email: string): Promise<void>;
    /** POST /auth/email/reset { email, code, password } — sets it, ends other sessions, signs in. */
    resetPassword(email: string, code: string, password: string): Promise<AuthSession>;
    /** Local-only demo session for exploring fictional fixtures. No network. */
    startDemoSession(): Promise<AuthSession>;
    /** POST /auth/refresh { refreshToken } — single use; the old refresh token stops working. */
    refresh(refreshToken: string): Promise<AuthSession>;
    /** POST /auth/logout { refreshToken } — ends this device's session. */
    signOut(refreshToken?: string): Promise<void>;
  };
  users: {
    /** GET /users/me — own account incl. the opaque billing UUID used as the RevenueCat app user ID. */
    me(): Promise<UserAccount>;
    /**
     * DELETE /users/me — needs a sign-in from the last 10 minutes (else 401 REAUTH_REQUIRED), so the
     * app signs in again first. The account is disabled at once, every session ends and a deletion
     * job removes its data. A store subscription is not cancelled (that happens in the store).
     */
    deleteMe(): Promise<void>;
  };
  me: {
    /** GET /profiles/options — areas, interests, prompts, Terms version and limits. */
    options(): Promise<ProfileOptions>;
    /** GET /profiles/me — 404 PROFILE_NOT_FOUND until onboarding is done; 403 UNDERAGE if refused. */
    getProfile(): Promise<MyProfile>;
    /**
     * PUT /profiles/me — creates the profile (finishing onboarding: needs birthDate and the Terms version)
     * or replaces it. 400 INVALID_TEXT / INVALID_INTEREST / DOB_LOCKED / VALIDATION_ERROR, 403 UNDERAGE,
     * 409 AGREEMENT_REQUIRED.
     */
    saveProfile(input: ProfileInput): Promise<MyProfile>;
    /**
     * POST /profiles/me/age-check { birthDate } — the birthday step. Resolves for 18+; 403 UNDERAGE is
     * recorded by the server and the account can then never finish onboarding.
     */
    ageCheck(birthDate: string): Promise<void>;
    /** GET /me/self-identification — only ever the member's own answer. */
    getSelfIdentification(): Promise<SelfIdentification>;
    /** PUT /me/self-identification — explicit consent for `consentVersion` (409 CONSENT_OUTDATED). */
    saveSelfIdentification(identities: IdentityOption[], consentVersion: string): Promise<SelfIdentification>;
    /** DELETE /me/self-identification — withdraws consent and deletes the answer immediately. */
    withdrawSelfIdentification(): Promise<void>;
    /** GET /me/consents — consent history, newest first. */
    consents(): Promise<ConsentRecord[]>;
    photos: {
      /** GET /profiles/me/photos — your photos in order. */
      list(): Promise<MyPhoto[]>;
      /**
       * POST /profiles/me/photos (multipart `photo`, Idempotency-Key). 400 INVALID_IMAGE / IMAGE_TOO_SMALL,
       * 409 PHOTO_LIMIT (6) or PROFILE_REQUIRED, 413 PAYLOAD_TOO_LARGE, 415 UNSUPPORTED_MEDIA_TYPE, 429.
       */
      upload(file: PhotoFile): Promise<MyPhoto>;
      /** PUT /profiles/me/photos/order { photoIds } — every id once, in the new order. */
      reorder(photoIds: string[]): Promise<MyPhoto[]>;
      /** DELETE /profiles/me/photos/:photoId */
      remove(photoId: string): Promise<void>;
    };
  };
  discovery: {
    /** GET /discovery?cursor=&limit= — excludes blocked, passed and liked members. */
    getCandidates(params: { cursor?: string | null; limit?: number }): Promise<Page<DiscoveryProfile>>;
  };
  likes: {
    /**
     * POST /likes { targetId, action } (Idempotency-Key) — a reciprocal like creates one match
     * atomically. Likes count against the daily allowance (429 QUOTA_EXCEEDED); passes never do.
     */
    decide(targetId: string, action: SwipeDecision): Promise<DecisionResult>;
    /** GET /likes/received — Plus: eligible profiles; Free: count only. */
    received(): Promise<ReceivedLikes>;
    /** POST /likes/undo — Plus only (403 PLUS_REQUIRED): restores the last pass (422 NOTHING_TO_UNDO). */
    undo(): Promise<{ profile: DiscoveryProfile }>;
  };
  matches: {
    /** GET /matches?cursor= — active matches, newest first (30 a page). Free for everyone. */
    list(cursor?: string | null): Promise<Page<MatchSummary>>;
    /** GET /matches/:matchId — 404 when not yours, ended or blocked (indistinguishable). */
    get(matchId: string): Promise<MatchDetail>;
    /** PUT /matches/:matchId/icebreaker { answer } (Idempotency-Key) — 409 ALREADY_ANSWERED, 400 INVALID_TEXT. */
    answer(matchId: string, answer: string): Promise<Icebreaker>;
    /** POST /matches/:matchId/unmatch (Idempotency-Key) — ends it for both, silently and for good. */
    unmatch(matchId: string): Promise<void>;
    /** GET /matches/:matchId/messages — newest first, 50 a page; `before` pages back, `after` polls for newer. Marks the chat read for you. */
    messages(matchId: string, page?: { before?: string | null; after?: string | null }): Promise<Page<ChatMessage>>;
    /** POST /matches/:matchId/messages { body, clientId } — 400 INVALID_TEXT, 429 MESSAGE_LIMIT; a retried clientId is stored once. */
    send(matchId: string, body: string, clientId: string): Promise<ChatMessage>;
    /** GET /matches/unread-count — conversations with an unread message (for the tab badge). */
    unreadCount(): Promise<number>;
  };
  subscriptions: {
    /** GET /subscriptions/me — verified state, capabilities and the plan catalog. The only source of "is Plus". 503 PREMIUM_STATE_UNAVAILABLE when it can't be confirmed. */
    get(): Promise<Subscription>;
    /** POST /subscriptions/sync — asks the server to reconcile with RevenueCat now (after purchase/restore). */
    sync(): Promise<Subscription>;
  };
  usage: {
    /** GET /usage/me — limits, used, remaining and reset times. */
    get(): Promise<Usage>;
  };
  ai: {
    /** POST /ai/profile-coach (Idempotency-Key) — 429 QUOTA_EXCEEDED, 503 FEATURE_DISABLED, 422 CONTENT_REJECTED. */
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
