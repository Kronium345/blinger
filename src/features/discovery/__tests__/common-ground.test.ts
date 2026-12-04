import { findCommonGround, joinList } from '../common-ground';

describe('findCommonGround', () => {
  const me = { interests: ['Cooking', 'Hiking', 'Live music'], goals: ['long-term' as const] };

  it('finds shared interests case-insensitively, keeping the other profile’s wording', () => {
    const result = findCommonGround(me, { interests: ['live music', 'Yoga', 'COOKING'], goals: ['new-friends'] });
    expect(result.sharedInterests).toEqual(['live music', 'COOKING']);
    expect(result.sharedGoals).toEqual([]);
    expect(result.summary).toBe('You both are into live music and cooking.');
  });

  it('mentions a shared goal before shared interests', () => {
    const result = findCommonGround(me, { interests: ['Hiking'], goals: ['long-term'] });
    expect(result.summary).toBe('You both want something long-term and are into hiking.');
  });

  it('returns no summary when nothing overlaps', () => {
    const result = findCommonGround(me, { interests: ['Chess'], goals: ['something-casual'] });
    expect(result).toEqual({ sharedInterests: [], sharedGoals: [], summary: null });
  });

  it('caps the sentence at three interests', () => {
    const result = findCommonGround(
      { interests: ['a', 'b', 'c', 'd'], goals: [] },
      { interests: ['a', 'b', 'c', 'd'], goals: [] },
    );
    expect(result.sharedInterests).toHaveLength(4);
    expect(result.summary).toBe('You both are into a, b and c.');
  });
});

describe('joinList', () => {
  it.each([
    [[], ''],
    [['a'], 'a'],
    [['a', 'b'], 'a and b'],
    [['a', 'b', 'c'], 'a, b and c'],
  ])('%j → %s', (items, expected) => {
    expect(joinList(items)).toBe(expected);
  });
});
