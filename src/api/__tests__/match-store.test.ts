import { DEMO_ME } from '../mock/fixtures';
import { createMembershipStore } from '../mock/membership-store';
import { createMockApi } from '../mock/mock-api';
import { createProfileStore } from '../mock/profile-store';
import { ApiError } from '../types';

// FICTIONAL members and fixtures only.
function setup() {
  let token: string | null = 'mock.alex.1';
  const profileStore = createProfileStore(['alex', 'demo-me'].map((id) => ({ ...DEMO_ME, id })));
  const api = createMockApi({
    latencyMs: 0,
    membership: createMembershipStore(),
    getAccessToken: () => token,
    likedYou: new Set(['demo-01', 'demo-04']),
    profileStore,
  });
  return { api, signInAs: (t: string | null) => (token = t) };
}

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'ok';
  } catch (error) {
    return error instanceof ApiError ? `${error.status} ${error.code}` : String(error);
  }
};

describe('mock matches and Break the Ice', () => {
  it('a mutual like creates one match listed with "your turn"', async () => {
    const { api } = setup();
    expect((await api.matches.list()).items).toEqual([]);
    const result = await api.likes.decide('demo-01', 'like');
    expect(result.matched).toBe(true);
    const { items } = await api.matches.list();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ matchId: result.matchId, profile: { id: 'demo-01' }, icebreaker: { status: 'your_turn' } });
    // A like without a like back is not a match.
    expect((await api.likes.decide('demo-02', 'like')).matched).toBe(false);
    expect((await api.matches.list()).items).toHaveLength(1);
  });

  it('answers are revealed only when both have answered and are never edited', async () => {
    const { api } = setup();
    const { matchId } = await api.likes.decide('demo-01', 'like');
    const mine = await api.matches.answer(matchId!, '  Tea in the park  ');
    expect(mine).toMatchObject({ myAnswer: 'Tea in the park', theyAnswered: false, theirAnswer: null });
    expect((await api.matches.list()).items[0]?.icebreaker.status).toBe('waiting');
    expect(await code(api.matches.answer(matchId!, 'Tea in the park'))).toBe('ok');
    expect(await code(api.matches.answer(matchId!, 'Something else'))).toBe('409 ALREADY_ANSWERED');
  });

  it('the demo member starts with a seeded match whose answer reveals after answering', async () => {
    const { api, signInAs } = setup();
    signInAs(null); // the demo member
    const { items } = await api.matches.list();
    expect(items).toHaveLength(1);
    const matchId = items[0]!.matchId;
    const before = await api.matches.get(matchId);
    expect(before.icebreaker).toMatchObject({ theyAnswered: true, theirAnswer: null });
    const after = await api.matches.answer(matchId, 'A long walk');
    expect(after.theirAnswer).toContain('sourdough');
    // The seeded match never appears in Discover.
    const deck = await api.discovery.getCandidates({ limit: 50 });
    expect(deck.items.map((p) => p.id)).not.toContain(items[0]!.profile.id);
  });

  it('checks answer text', async () => {
    const { api } = setup();
    const { matchId } = await api.likes.decide('demo-01', 'like');
    expect(await code(api.matches.answer(matchId!, 'find me @someone'))).toBe('400 INVALID_TEXT');
    expect(await code(api.matches.answer(matchId!, '   '))).toBe('400 VALIDATION_ERROR');
    expect(await code(api.matches.answer(matchId!, 'x'.repeat(301)))).toBe('400 VALIDATION_ERROR');
  });

  it('unmatch, block and report end the match; it is then a 404', async () => {
    const { api } = setup();
    const a = await api.likes.decide('demo-01', 'like');
    const b = await api.likes.decide('demo-04', 'like');
    await api.matches.unmatch(a.matchId!);
    expect(await code(api.matches.get(a.matchId!))).toBe('404 NOT_FOUND');
    await api.safety.block('demo-04');
    expect(await code(api.matches.get(b.matchId!))).toBe('404 NOT_FOUND');
    expect((await api.matches.list()).items).toEqual([]);
  });

  it('needs a finished profile', async () => {
    const { api, signInAs } = setup();
    signInAs('mock.newcomer.1');
    expect(await code(api.matches.list())).toBe('409 PROFILE_REQUIRED');
  });
});
