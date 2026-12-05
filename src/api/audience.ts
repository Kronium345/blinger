import type { Gender, ShowMe } from './types';

const GENDERS_FOR: Record<ShowMe, Gender[]> = { men: ['man'], women: ['woman'], everyone: ['man', 'woman'] };

type Member = { gender?: Gender | null; showMe?: ShowMe | null };

/**
 * The two-way rule, as in api-blinger: A sees B only if B's gender is in A's "Show me" and A's
 * gender is in B's. Anyone without both answers fits no one.
 */
export function fitsEachOther(a: Member, b: Member): boolean {
  if (!a.gender || !a.showMe || !b.gender || !b.showMe) return false;
  return GENDERS_FOR[a.showMe].includes(b.gender) && GENDERS_FOR[b.showMe].includes(a.gender);
}
