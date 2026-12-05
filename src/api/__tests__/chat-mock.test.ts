import { DEMO_MATCHES, DEMO_ME, DEMO_PROFILES } from '../mock/fixtures';
import { createMatchStore, MOCK_REPLY } from '../mock/match-store';
import { createMembershipStore } from '../mock/membership-store';
import { createMockApi } from '../mock/mock-api';
import { createProfileStore } from '../mock/profile-store';
import { ApiError, messageCursor } from '../types';

// FICTIONAL members and fixtures only.
function setup() {
  let clock = new Date('2026-12-04T12:00:00Z').getTime();
  const matchStore = createMatchStore({ profiles: DEMO_PROFILES, seed: DEMO_MATCHES, now: () => new Date(clock) });
  const api = createMockApi({
    latencyMs: 0,
    membership: createMembershipStore(),
    getAccessToken: () => 'mock.demo-me.1',
    likedYou: new Set(['demo-01']),
    profileStore: createProfileStore([{ ...DEMO_ME, id: 'demo-me' }]),
    matchStore,
  });
  return { api, advance: (ms: number) => (clock += ms) };
}

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'ok';
  } catch (error) {
    return error instanceof ApiError ? `${error.status} ${error.code}` : String(error);
  }
};

const seeded = 'match-demo-me-demo-05';

describe('mock chat', () => {
  it('the seeded demo match has a preview and one unread conversation, cleared by reading', async () => {
    const { api } = setup();
    const [first] = (await api.matches.list()).items;
    expect(first).toMatchObject({ matchId: seeded, unread: true, lastMessage: { fromMe: false } });
    expect(await api.matches.unreadCount()).toBe(1);
    const page = await api.matches.messages(seeded);
    expect(page.items).toHaveLength(2);
    expect(page.items[0]!.body).toMatch(/bakery/);
    expect(await api.matches.unreadCount()).toBe(0);
  });

  it('sends, keeps a retried clientId once, and a fictional member replies once after a short delay', async () => {
    const { api, advance } = setup();
    const sent = await api.matches.send(seeded, '  Try the one by the station!  ', 'client-1');
    expect(sent).toMatchObject({ from: 'me', body: 'Try the one by the station!', clientId: 'client-1' });
    expect((await api.matches.send(seeded, 'Try the one by the station!', 'client-1')).id).toBe(sent.id);
    expect(await api.matches.messages(seeded, { after: messageCursor(sent) })).toEqual({ items: [], nextCursor: null });

    advance(3500);
    const polled = await api.matches.messages(seeded, { after: messageCursor(sent) });
    expect(polled.items.map((m) => [m.from, m.body])).toEqual([['them', MOCK_REPLY]]);
    expect(polled.items[0]).not.toHaveProperty('clientId');

    await api.matches.send(seeded, 'Sounds good', 'client-2');
    advance(10_000);
    const all = await api.matches.messages(seeded);
    expect(all.items.filter((m) => m.body === MOCK_REPLY)).toHaveLength(1);
  });

  it('refuses links, allows contact details, and checks length', async () => {
    const { api } = setup();
    expect(await code(api.matches.send(seeded, 'see www.example.net', 'c1'))).toBe('400 INVALID_TEXT');
    expect(await code(api.matches.send(seeded, 'My number is 07700 900123', 'c2'))).toBe('ok');
    expect(await code(api.matches.send(seeded, '   ', 'c3'))).toBe('400 VALIDATION_ERROR');
  });

  it('allows 10 in a row before they reply', async () => {
    const { api } = setup();
    const { matchId } = await api.likes.decide('demo-01', 'like');
    for (let i = 0; i < 10; i++) await api.matches.send(matchId!, `m${i}`, `c${i}`);
    expect(await code(api.matches.send(matchId!, 'eleven', 'c10'))).toBe('429 MESSAGE_LIMIT');
  });

  it('unmatch and block end the chat', async () => {
    const { api } = setup();
    await api.matches.send(seeded, 'Hi', 'c1');
    await api.safety.block('demo-05');
    expect(await code(api.matches.messages(seeded))).toBe('404 NOT_FOUND');
    expect(await code(api.matches.send(seeded, 'Hi', 'c2'))).toBe('404 NOT_FOUND');
    expect(await api.matches.unreadCount()).toBe(0);

    const { matchId } = await api.likes.decide('demo-01', 'like');
    await api.matches.send(matchId!, 'Hi', 'c3');
    await api.matches.unmatch(matchId!);
    expect(await code(api.matches.messages(matchId!))).toBe('404 NOT_FOUND');
  });

  it('orders the list by latest activity', async () => {
    const { api, advance } = setup();
    const { matchId } = await api.likes.decide('demo-01', 'like');
    expect((await api.matches.list()).items[0]!.matchId).toBe(matchId);
    advance(60_000);
    await api.matches.send(seeded, 'Back to you', 'c1');
    expect((await api.matches.list()).items.map((m) => m.matchId)).toEqual([seeded, matchId]);
  });
});
