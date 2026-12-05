import { DEMO_ME } from '../mock/fixtures';
import { createMockApi } from '../mock/mock-api';
import { MOCK_PROFILE_OPTIONS } from '../mock/profile-options';
import { ApiError, type ProfileInput } from '../types';

/** The mock follows api-blinger's onboarding rules and error codes (FICTIONAL members only). */
function setup() {
  let token: string | null = 'mock.new-member.1';
  const api = createMockApi({ latencyMs: 0, getAccessToken: () => token });
  return { api, signInAs: (user: string) => (token = `mock.${user}.1`) };
}

const valid: ProfileInput = {
  displayName: 'Ada',
  birthDate: '1996-04-20',
  areaId: 'leeds',
  goals: ['long-term'],
  gender: 'woman',
  showMe: 'everyone',
  interests: ['Cooking', 'hiking'],
  customInterests: ['Afrobeats', 'live music'],
  bio: 'Fictional test member.',
  prompt: { questionId: 'perfect-sunday', answer: 'Market, lunch, a gig.' },
  acceptAgreementVersion: MOCK_PROFILE_OPTIONS.agreementVersion,
};

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'ok';
  } catch (e) {
    return e instanceof ApiError ? e.code : 'unknown';
  }
};

describe('mock onboarding', () => {
  it('needs a profile before discovery, then saves one', async () => {
    const { api } = setup();
    expect(await code(api.me.getProfile())).toBe('PROFILE_NOT_FOUND');
    expect(await code(api.discovery.getCandidates({}))).toBe('PROFILE_REQUIRED');
    const saved = await api.me.saveProfile(valid);
    expect(saved).toMatchObject({
      areaLabel: 'Leeds',
      interests: ['Cooking', 'Hiking', 'Live music'],
      customInterests: ['Afrobeats'],
      prompt: { question: 'A perfect Sunday looks like…' },
    });
    expect(await code(api.discovery.getCandidates({}))).toBe('ok');
  });

  it('starts the demo member onboarded', async () => {
    const { api, signInAs } = setup();
    signInAs(DEMO_ME.id);
    expect((await api.me.getProfile()).id).toBe(DEMO_ME.id);
  });

  it('locks out under-18s, locks the birth date and needs the Terms', async () => {
    const { api, signInAs } = setup();
    expect(await code(api.me.ageCheck('2015-01-01'))).toBe('UNDERAGE');
    expect(await code(api.me.saveProfile(valid))).toBe('UNDERAGE');
    expect(await code(api.me.getProfile())).toBe('UNDERAGE');

    signInAs('other');
    expect(await code(api.me.saveProfile({ ...valid, acceptAgreementVersion: undefined }))).toBe('AGREEMENT_REQUIRED');
    await api.me.saveProfile(valid);
    expect(await code(api.me.saveProfile({ ...valid, birthDate: '1990-01-01' }))).toBe('DOB_LOCKED');
    expect(await code(api.me.saveProfile({ ...valid, bio: 'call 07700 900123' }))).toBe('INVALID_TEXT');
    expect(await code(api.me.saveProfile({ ...valid, interests: ['Not a thing', 'Cooking', 'Hiking'] }))).toBe('INVALID_INTEREST');
  });

  it('keeps self-identification optional, consented and withdrawable', async () => {
    const { api } = setup();
    const { consentVersion, answer } = await api.me.getSelfIdentification();
    expect(answer).toBeNull();
    expect(await code(api.me.saveSelfIdentification(['black'], 'old'))).toBe('CONSENT_OUTDATED');
    await api.me.saveSelfIdentification(['black', 'redhead'], consentVersion);
    expect((await api.me.getSelfIdentification()).answer?.identities).toEqual(['black', 'redhead']);
    await api.me.withdrawSelfIdentification();
    expect((await api.me.getSelfIdentification()).answer).toBeNull();
    const consents = await api.me.consents();
    expect(consents).toHaveLength(1);
    expect(consents[0]?.withdrawnAt).not.toBeNull();
  });
});
