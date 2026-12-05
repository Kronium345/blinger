import { DEMO_ME } from '@/api/mock/fixtures';

import { profileToInput } from '../profile-input';

describe('profileToInput', () => {
  it('keeps the profile as it is and applies the new answers', () => {
    const input = profileToInput({ ...DEMO_ME, gender: null, showMe: null }, { gender: 'man', showMe: 'everyone' });
    expect(input).toMatchObject({ displayName: DEMO_ME.displayName, areaId: DEMO_ME.areaId, gender: 'man', showMe: 'everyone' });
    expect(input).not.toHaveProperty('birthDate');
  });

  it('refuses a profile still missing an answer', () => {
    expect(() => profileToInput({ ...DEMO_ME, gender: null, showMe: null }, { gender: 'man' })).toThrow();
  });
});
