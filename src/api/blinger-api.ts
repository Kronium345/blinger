import type {
  AuthProvider,
  AuthSession,
  DecisionResult,
  DiscoveryProfile,
  MyProfile,
  Page,
  ReportInput,
  SwipeDecision,
} from './types';

/**
 * Everything the app asks of the backend. Two implementations:
 *  - `createMockApi()`  in-memory fictional fixtures (default, Phase 1)
 *  - `createHttpApi()`  api-blinger (Node.js + Express + MongoDB), same contract
 *
 * Comments give the REST route each call maps to. The actor is always derived from the
 * session on the server; the app never sends its own user id.
 */
export interface BlingerApi {
  auth: {
    /** POST /v1/auth/:provider { idToken } — server verifies the provider token. */
    signInWithProvider(provider: Exclude<AuthProvider, 'demo'>, idToken: string): Promise<AuthSession>;
    /** Local-only demo session for exploring fictional fixtures. No network. */
    startDemoSession(): Promise<AuthSession>;
    /** POST /v1/auth/refresh { refreshToken } */
    refresh(refreshToken: string): Promise<AuthSession>;
    /** POST /v1/auth/sign-out — revokes the refresh session. */
    signOut(): Promise<void>;
  };
  me: {
    /** GET /v1/me/profile */
    getProfile(): Promise<MyProfile>;
  };
  discovery: {
    /** GET /v1/discovery?cursor=&limit= — excludes blocked, passed and liked members. */
    getCandidates(params: { cursor?: string | null; limit?: number }): Promise<Page<DiscoveryProfile>>;
  };
  likes: {
    /** POST /v1/likes { targetId, decision } — a reciprocal like creates one match atomically. */
    decide(targetId: string, decision: SwipeDecision): Promise<DecisionResult>;
  };
  safety: {
    /** POST /v1/reports */
    report(input: ReportInput): Promise<void>;
    /** POST /v1/blocks { targetId } — removes both members from each other's discovery. */
    block(targetId: string): Promise<void>;
  };
}
