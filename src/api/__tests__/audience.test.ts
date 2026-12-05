import { fitsEachOther } from '../audience';
import { createMockApi } from '../mock/mock-api';
import { DEMO_PROFILES } from '../mock/fixtures';
import { MOCK_PROFILE_OPTIONS } from '../mock/profile-options';
import type { ProfileInput } from '../types';

describe('two-way gender rule', () => {
  it('needs each to fit the other’s choice', () => {
    expect(fitsEachOther({ gender: 'woman', showMe: 'men' }, { gender: 'man', showMe: 'women' })).toBe(true);
    expect(fitsEachOther({ gender: 'woman', showMe: 'men' }, { gender: 'man', showMe: 'men' })).toBe(false);
    expect(fitsEachOther({ gender: 'woman', showMe: 'women' }, { gender: 'woman', showMe: 'everyone' })).toBe(true);
    expect(fitsEachOther({ gender: 'man', showMe: 'everyone' }, { gender: 'woman', showMe: 'women' })).toBe(false);
    expect(fitsEachOther({ gender: 'man', showMe: 'everyone' }, { gender: null, showMe: null })).toBe(false);
  });

  it('the mock filters Discover both ways and refuses a like outside the rule', async () => {
    let token = 'mock.member-1.1';
    const api = createMockApi({ latencyMs: 0, getAccessToken: () => token });
    const input: ProfileInput = {
      displayName: 'Sam',
      birthDate: '1994-02-01',
      areaId: 'leeds',
      goals: ['long-term'],
      gender: 'man',
      showMe: 'women',
      interests: ['Cooking', 'Hiking', 'Reading'],
      customInterests: [],
      bio: '',
      prompt: null,
      acceptAgreementVersion: MOCK_PROFILE_OPTIONS.agreementVersion,
    };
    await api.me.saveProfile(input);
    const page = await api.discovery.getCandidates({ limit: 50 });
    expect(page.items.length).toBeGreaterThan(0);
    for (const p of page.items) expect(p.gender).toBe('woman');
    const man = DEMO_PROFILES.find((p) => p.gender === 'man')!;
    await expect(api.likes.decide(man.id, 'like')).rejects.toMatchObject({ status: 404 });
    token = 'mock.member-2.1';
    await api.me.saveProfile({ ...input, gender: 'woman', showMe: 'women' });
    const women = await api.discovery.getCandidates({ limit: 50 });
    // Only women who want to see women or everyone.
    expect(women.items.map((p) => p.id).sort()).toEqual(['demo-01', 'demo-03', 'demo-07']);
  });
});
