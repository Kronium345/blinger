import type { Area } from '@/api';

import { ageOn, formatDob, parseDob } from '../age';
import { allInterests, curatedMatch, customTagError, interestCountError } from '../interests';
import { nearestArea, searchAreas } from '../nearest-area';
import { containsContactInfo, displayNameError, freeTextError } from '../profile-text';

const today = new Date(2026, 0, 15); // 15 January 2026, local time

describe('date of birth', () => {
  it('accepts an adult and pads the ISO date', () => {
    expect(parseDob('7', '3', '1995', today)).toEqual({
      ok: true,
      iso: '1995-03-07',
      age: 30,
    });
  });

  it('turns 18 on the birthday', () => {
    expect(parseDob('15', '1', '2008', today)).toMatchObject({
      ok: true,
      age: 18,
    });
    expect(parseDob('16', '1', '2008', today)).toEqual({
      ok: false,
      error: 'Blinger is for adults aged 18 and over.',
    });
  });

  it('explains each kind of mistake', () => {
    expect(parseDob('', '1', '1990', today)).toMatchObject({
      error: 'Enter your full date of birth.',
    });
    expect(parseDob('aa', '1', '1990', today)).toMatchObject({
      error: 'Use numbers, like 07 03 1995.',
    });
    expect(parseDob('31', '2', '1990', today)).toMatchObject({
      error: 'That date doesn’t exist. Check the day and month.',
    });
    expect(parseDob('1', '13', '1990', today)).toMatchObject({
      error: 'That date doesn’t exist. Check the day and month.',
    });
    expect(parseDob('1', '1', '2027', today)).toMatchObject({
      error: 'That date is in the future.',
    });
    expect(parseDob('1', '1', '1890', today)).toMatchObject({
      error: 'Check the year.',
    });
  });

  it('counts 29 February birthdays on 1 March', () => {
    expect(ageOn('2008-02-29', new Date(2026, 1, 28))).toBe(17);
    expect(ageOn('2008-02-29', new Date(2026, 2, 1))).toBe(18);
  });

  it('formats a stored date for its owner', () => {
    expect(formatDob('1996-04-20')).toBe('20 April 1996');
  });
});

describe('areas', () => {
  const areas: Area[] = [
    { id: 'leeds', label: 'Leeds', lat: 53.8, lon: -1.549 },
    { id: 'york', label: 'York', lat: 53.96, lon: -1.082 },
    { id: 'derry', label: 'Derry~Londonderry', lat: 54.997, lon: -7.309 },
  ];

  it('suggests the nearest centre', () => {
    expect(nearestArea({ lat: 53.83, lon: -1.6 }, areas)?.id).toBe('leeds');
    expect(nearestArea({ lat: 53.95, lon: -1.1 }, areas)?.id).toBe('york');
  });

  it('does not guess when nothing is close', () => {
    expect(nearestArea({ lat: 48.85, lon: 2.35 }, areas)).toBeNull();
  });

  it('searches without case or accents, sorted by name', () => {
    expect(searchAreas(areas, 'DERRY').map((a) => a.id)).toEqual(['derry']);
    expect(searchAreas(areas, '').map((a) => a.id)).toEqual(['derry', 'leeds', 'york']);
  });
});

describe('profile text', () => {
  const limits = { min: 2, max: 40 };
  it('checks names', () => {
    expect(displayNameError('Siobhán', limits)).toBeNull();
    expect(displayNameError("  Mary-Jane  O'Neill ", limits)).toBeNull();
    expect(displayNameError('A', limits)).toBe('Enter at least 2 letters.');
    expect(displayNameError('Ada_99', limits)).toBe('Use letters, spaces, apostrophes or hyphens.');
  });

  it('flags contact details but not ordinary numbers', () => {
    expect(containsContactInfo('call 07700 900123')).toBe(true);
    expect(containsContactInfo('add me @fictional_ada')).toBe(true);
    expect(containsContactInfo('www.example.test')).toBe(true);
    expect(containsContactInfo('Born in 1994, 2 cats')).toBe(false);
    expect(freeTextError('x'.repeat(501), 500)).toBe('Keep it to 500 characters.');
  });
});

describe('interests', () => {
  const limits = { max: 3, minLength: 2, maxLength: 30 };
  it('checks custom tags', () => {
    expect(customTagError('Afrobeats', [], limits)).toBeNull();
    expect(customTagError('x', [], limits)).toBe('Use 2–30 characters.');
    expect(customTagError('Pizza 🍕', [], limits)).toBe('Use letters, numbers, spaces, & or -.');
    expect(customTagError('afrobeats', ['Afrobeats'], limits)).toBe('You’ve already added that.');
    expect(customTagError('my-site.com', [], limits)).toBe('Use letters, numbers, spaces, & or -.');
  });

  it('turns a typed tag that is on the list into the listed one', () => {
    expect(curatedMatch('  live MUSIC', ['Cooking', 'Live music'])).toBe('Live music');
    expect(curatedMatch('Afrobeats', ['Cooking'])).toBeNull();
  });

  it('counts the total', () => {
    expect(interestCountError(2, { min: 3, max: 10 })).toBe('Pick at least 3 (2 so far).');
    expect(interestCountError(3, { min: 3, max: 10 })).toBeNull();
    expect(allInterests({ interests: ['Cooking'], customInterests: ['Afrobeats'] })).toEqual(['Cooking', 'Afrobeats']);
  });
});
