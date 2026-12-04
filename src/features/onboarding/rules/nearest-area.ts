import type { Area } from '@/api';

const EARTH_RADIUS_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** Farther than this from every listed centre, we ask the member to choose instead of guessing. */
export const MAX_SUGGESTION_KM = 80;

/**
 * The nearest listed area to a position, worked out on the device. Returns only the area: the
 * position itself is never stored or sent anywhere.
 */
export function nearestArea(position: { lat: number; lon: number }, areas: Area[]): Area | null {
  let best: Area | null = null;
  let bestKm = Infinity;
  for (const area of areas) {
    const km = distanceKm(position, area);
    if (km < bestKm) {
      best = area;
      bestKm = km;
    }
  }
  return bestKm <= MAX_SUGGESTION_KM ? best : null;
}

/** Case- and accent-insensitive search for the area list. */
export function searchAreas(areas: Area[], query: string): Area[] {
  const fold = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const q = fold(query.trim());
  const sorted = [...areas].sort((a, b) => a.label.localeCompare(b.label, 'en-GB'));
  return q ? sorted.filter((a) => fold(a.label).includes(q)) : sorted;
}
