import { ageOn } from '@/features/onboarding/rules/age';
import { curatedMatch, customTagError, interestCountError, normaliseTag, tagKey } from '@/features/onboarding/rules/interests';
import { containsContactInfo, displayNameError } from '@/features/onboarding/rules/profile-text';

import { ApiError, type ConsentRecord, type Gender, type IdentityOption, type ShowMe, type MyProfile, type ProfileInput, type SelfIdentification } from '../types';
import { MOCK_PROFILE_OPTIONS, MOCK_SELF_ID_CONSENT_VERSION } from './profile-options';

const options = MOCK_PROFILE_OPTIONS;
const invalid = (message: string) => new ApiError(message, 400, 'VALIDATION_ERROR');
const invalidText = () =>
  new ApiError('Please remove links, contact details or words that are not allowed on Blinger.', 400, 'INVALID_TEXT');

/**
 * In-memory profiles, Terms acceptance and optional self-identification for the mock API, with the
 * same rules and error codes as api-blinger. Self-identification is kept in its own map and never
 * read by anything else, as on the server.
 */
export function createProfileStore(seed: MyProfile[], now: () => Date = () => new Date()) {
  const profiles = new Map(seed.map((p) => [p.id, p]));
  const underage = new Set<string>();
  const selfId = new Map<string, { identities: IdentityOption[]; updatedAt: string }>();
  const consents = new Map<string, ConsentRecord[]>();

  const requireAdult = (userId: string) => {
    if (underage.has(userId)) throw new ApiError('Blinger is for adults aged 18 and over.', 403, 'UNDERAGE');
  };

  function selfIdView(userId: string): SelfIdentification {
    return {
      answer: selfId.get(userId) ?? null,
      options: ['black', 'redhead'],
      consentVersion: MOCK_SELF_ID_CONSENT_VERSION,
    };
  }

  return {
    get(userId: string): MyProfile {
      requireAdult(userId);
      const profile = profiles.get(userId);
      if (!profile) throw new ApiError('You have not created a profile yet.', 404, 'PROFILE_NOT_FOUND');
      return profile;
    },

    /** Gender and "Show me" for the two-way rule; 409 PROFILE_INCOMPLETE without them, as on the server. */
    audience(userId: string): { gender: Gender; showMe: ShowMe } {
      const profile = profiles.get(userId);
      if (!profile) throw new ApiError('Finish setting up your profile first.', 409, 'PROFILE_REQUIRED');
      if (!profile.gender || !profile.showMe) {
        throw new ApiError('Add your gender and who you’d like to see to your profile first.', 409, 'PROFILE_INCOMPLETE');
      }
      return { gender: profile.gender, showMe: profile.showMe };
    },

    /** Discovery and likes need a finished profile, as on the server. */
    requireProfile(userId: string) {
      if (!profiles.has(userId)) throw new ApiError('Finish setting up your profile first.', 409, 'PROFILE_REQUIRED');
    },

    save(userId: string, input: ProfileInput): MyProfile {
      requireAdult(userId);
      const { limits } = options;
      const nameError = displayNameError(input.displayName, limits.displayName);
      if (nameError) throw nameError.includes('links') ? invalidText() : invalid(nameError);
      if (input.bio.length > limits.bio.max) throw invalid('Bio is too long.');
      if (containsContactInfo(input.bio)) throw invalidText();
      const area = options.areas.find((a) => a.id === input.areaId);
      if (!area) throw invalid('Choose an area from the list.');
      if (input.goals.length < limits.goals.min) throw invalid('Pick at least one goal.');
      if (!options.genders.some((g) => g.id === input.gender)) throw invalid('Choose your gender.');
      if (!options.showMe.some((s) => s.id === input.showMe)) throw invalid('Choose who you’d like to see.');

      const curatedList = options.interestGroups.flatMap((g) => g.interests);
      const curated: string[] = [];
      for (const raw of input.interests) {
        const match = curatedMatch(raw, curatedList);
        if (!match) throw new ApiError('That interest is not on the list.', 400, 'INVALID_INTEREST');
        if (!curated.includes(match)) curated.push(match);
      }
      const custom: string[] = [];
      for (const raw of input.customInterests) {
        const listed = curatedMatch(raw, curatedList);
        if (listed) {
          if (!curated.includes(listed)) curated.push(listed);
          continue;
        }
        const error = customTagError(raw, [...curated, ...custom], {
          ...limits.customInterests,
          max: Infinity,
        });
        if (error && !error.startsWith('You’ve')) throw new ApiError(error, 400, 'INVALID_INTEREST');
        if (!custom.some((c) => tagKey(c) === tagKey(raw))) custom.push(normaliseTag(raw));
      }
      if (custom.length > limits.customInterests.max) throw invalid(`You can add up to ${limits.customInterests.max} of your own.`);
      const countError = interestCountError(curated.length + custom.length, limits.interests);
      if (countError) throw invalid(countError);

      let prompt: MyProfile['prompt'] = null;
      if (input.prompt) {
        const question = options.promptQuestions.find((q) => q.id === input.prompt?.questionId);
        if (!question) throw invalid('Choose a prompt from the list.');
        if (containsContactInfo(input.prompt.answer)) throw invalidText();
        prompt = {
          questionId: question.id,
          question: question.question,
          answer: input.prompt.answer.trim(),
        };
      }

      const existing = profiles.get(userId);
      let birthDate = existing?.birthDate ?? null;
      if (birthDate) {
        if (input.birthDate && input.birthDate !== birthDate) {
          throw new ApiError('Your date of birth can’t be changed in the app. Contact support if it’s wrong.', 400, 'DOB_LOCKED');
        }
      } else {
        if (!input.birthDate) throw invalid('Enter your date of birth.');
        const age = ageOn(input.birthDate, now());
        if (age < 0 || age > 120) throw invalid('Enter a real date of birth.');
        if (age < limits.minimumAge) {
          underage.add(userId);
          throw new ApiError('Blinger is for adults aged 18 and over.', 403, 'UNDERAGE');
        }
        birthDate = input.birthDate;
      }

      const accepting = input.acceptAgreementVersion === options.agreementVersion;
      if ((input.acceptAgreementVersion && !accepting) || (existing?.agreementVersion !== options.agreementVersion && !accepting)) {
        throw new ApiError('Please accept the latest Terms and Community Guidelines.', 409, 'AGREEMENT_REQUIRED', {
          version: options.agreementVersion,
        });
      }

      const saved: MyProfile = {
        id: userId,
        displayName: input.displayName.trim().replace(/\s+/g, ' '),
        birthDate,
        age: ageOn(birthDate, now()),
        areaId: area.id,
        areaLabel: area.label,
        bio: input.bio.trim(),
        goals: [...new Set(input.goals)],
        gender: input.gender,
        showMe: input.showMe,
        interests: curated,
        customInterests: custom,
        prompt,
        agreementVersion: options.agreementVersion,
      };
      profiles.set(userId, saved);
      return saved;
    },

    ageCheck(userId: string, birthDate: string) {
      requireAdult(userId);
      const age = ageOn(birthDate, now());
      if (age < 0 || age > 120) throw invalid('Enter a real date of birth.');
      if (age < options.limits.minimumAge) {
        underage.add(userId);
        throw new ApiError('Blinger is for adults aged 18 and over.', 403, 'UNDERAGE');
      }
    },

    getSelfIdentification: selfIdView,

    saveSelfIdentification(userId: string, identities: IdentityOption[], consentVersion: string): SelfIdentification {
      if (consentVersion !== MOCK_SELF_ID_CONSENT_VERSION) {
        throw new ApiError('Please review the updated explanation first.', 409, 'CONSENT_OUTDATED');
      }
      const unique = [...new Set(identities)];
      if (unique.length === 0 || unique.some((i) => i !== 'black' && i !== 'redhead')) throw invalid('Choose at least one option.');
      const at = now().toISOString();
      const list = consents.get(userId) ?? [];
      if (!list.some((c) => c.withdrawnAt === null)) {
        list.unshift({
          id: `consent-${list.length + 1}`,
          purpose: 'self-identification',
          version: consentVersion,
          grantedAt: at,
          withdrawnAt: null,
        });
      }
      consents.set(userId, list);
      selfId.set(userId, { identities: unique, updatedAt: at });
      return selfIdView(userId);
    },

    withdrawSelfIdentification(userId: string) {
      selfId.delete(userId);
      const at = now().toISOString();
      consents.set(
        userId,
        (consents.get(userId) ?? []).map((c) => (c.withdrawnAt === null ? { ...c, withdrawnAt: at } : c)),
      );
    },

    consents: (userId: string) => consents.get(userId) ?? [],

    forget(userId: string) {
      profiles.delete(userId);
      selfId.delete(userId);
      consents.delete(userId);
    },
  };
}

export type ProfileStore = ReturnType<typeof createProfileStore>;
