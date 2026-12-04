import { createMockApi } from '../mock/mock-api';
import { DEMO_PROFILES } from '../mock/fixtures';
import { ApiError } from '../types';

const make = () => createMockApi({ latencyMs: 0 });

describe('mock API', () => {
  it('only serves clearly labelled fictional fixtures with no photos', async () => {
    const api = make();
    const page = await api.discovery.getCandidates({ limit: 50 });
    // The demo member's seeded match (DEMO_MATCHES) never shows in Discover.
    expect(page.items.length).toBe(DEMO_PROFILES.length - 1);
    for (const profile of page.items) {
      expect(profile.isFixture).toBe(true);
      expect(profile.id).toMatch(/^demo-/);
      expect(profile.photos).toEqual([]);
    }
  });

  it('paginates with a cursor', async () => {
    const api = make();
    const first = await api.discovery.getCandidates({ limit: 3 });
    expect(first.items).toHaveLength(3);
    const second = await api.discovery.getCandidates({ cursor: first.nextCursor, limit: 3 });
    expect(second.items[0].id).toBe(first.nextCursor);
    expect(second.items.map((p) => p.id)).not.toContain(first.items[0].id);
  });

  it('removes decided profiles from discovery', async () => {
    const api = make();
    await api.likes.decide('demo-02', 'pass');
    await api.likes.decide('demo-03', 'like');
    const ids = (await api.discovery.getCandidates({ limit: 50 })).items.map((p) => p.id);
    expect(ids).not.toContain('demo-02');
    expect(ids).not.toContain('demo-03');
  });

  it('matches only on a like of someone who liked you', async () => {
    const api = createMockApi({ latencyMs: 0, likedYou: new Set(['demo-01']) });
    await expect(api.likes.decide('demo-01', 'like')).resolves.toEqual({ matched: true, matchId: 'match-demo-me-demo-01' });
    await expect(api.likes.decide('demo-02', 'like')).resolves.toEqual({ matched: false, matchId: null });
  });

  it('a pass never matches, even if they liked you', async () => {
    const api = createMockApi({ latencyMs: 0, likedYou: new Set(['demo-01']) });
    await expect(api.likes.decide('demo-01', 'pass')).resolves.toEqual({ matched: false, matchId: null });
  });

  it('blocking removes the profile and rejects later decisions', async () => {
    const api = make();
    await api.safety.block('demo-05');
    const ids = (await api.discovery.getCandidates({ limit: 50 })).items.map((p) => p.id);
    expect(ids).not.toContain('demo-05');
    await expect(api.likes.decide('demo-05', 'like')).rejects.toBeInstanceOf(ApiError);
  });

  it('rejects reports for unknown profiles', async () => {
    const api = make();
    await expect(api.safety.report({ targetId: 'nobody', reason: 'scam' })).rejects.toMatchObject({ status: 404 });
  });

  it('starts a demo session flagged as demo', async () => {
    const session = await make().auth.startDemoSession();
    expect(session.isDemo).toBe(true);
    expect(session.provider).toBe('demo');
  });
});
