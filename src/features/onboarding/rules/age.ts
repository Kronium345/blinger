/**
 * Date-of-birth entry for onboarding. The member types day, month and year in separate numeric fields
 * (no picker: works with screen readers and large text). The server re-checks everything with the UK
 * date; this only gives instant, plain feedback.
 */
export type DobResult = { ok: true; iso: string; age: number } | { ok: false; error: string };

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** Whole years on `today`'s calendar date. A 29 February birthday counts on 1 March in other years. */
export function ageOn(iso: string, today: Date): number {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const ty = today.getFullYear();
  const tm = today.getMonth() + 1;
  const td = today.getDate();
  let age = ty - y;
  if (tm < m || (tm === m && td < d)) age -= 1;
  return age;
}

export function parseDob(day: string, month: string, year: string, today: Date, minimumAge = 18): DobResult {
  const [d, m, y] = [day, month, year].map((v) => v.trim());
  if (!d || !m || !y) return { ok: false, error: 'Enter your full date of birth.' };
  if (!/^\d{1,2}$/.test(d) || !/^\d{1,2}$/.test(m) || !/^\d{4}$/.test(y)) {
    return { ok: false, error: 'Use numbers, like 07 03 1995.' };
  }
  const [dn, mn, yn] = [Number(d), Number(m), Number(y)];
  const probe = new Date(Date.UTC(yn, mn - 1, dn));
  if (mn < 1 || mn > 12 || probe.getUTCFullYear() !== yn || probe.getUTCMonth() !== mn - 1 || probe.getUTCDate() !== dn) {
    return {
      ok: false,
      error: 'That date doesn’t exist. Check the day and month.',
    };
  }
  const iso = `${pad(yn, 4)}-${pad(mn)}-${pad(dn)}`;
  const age = ageOn(iso, today);
  if (age < 0) return { ok: false, error: 'That date is in the future.' };
  if (age > 120) return { ok: false, error: 'Check the year.' };
  if (age < minimumAge)
    return {
      ok: false,
      error: `Blinger is for adults aged ${minimumAge} and over.`,
    };
  return { ok: true, iso, age };
}

/** "20 April 1996" for showing a stored date back to its owner. */
export function formatDob(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
