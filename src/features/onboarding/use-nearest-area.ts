import * as Location from 'expo-location';
import { useState } from 'react';

import type { Area } from '@/api';

import { nearestArea } from './rules/nearest-area';

export type NearestAreaState =
  { kind: 'idle' } | { kind: 'locating' } | { kind: 'found'; area: Area } | { kind: 'denied' } | { kind: 'too-far' } | { kind: 'failed' };

/**
 * Asks for location once (foreground, lowest accuracy), finds the nearest listed area on the device,
 * and forgets the position. Nothing but the chosen area ID ever leaves the phone.
 */
export function useNearestArea(areas: Area[]) {
  const [state, setState] = useState<NearestAreaState>({ kind: 'idle' });

  async function locate() {
    setState({ kind: 'locating' });
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setState({ kind: 'denied' });
        return;
      }
      const position =
        (await Location.getLastKnownPositionAsync({ maxAge: 30 * 60_000 })) ??
        (await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Lowest,
        }));
      const area = nearestArea({ lat: position.coords.latitude, lon: position.coords.longitude }, areas);
      setState(area ? { kind: 'found', area } : { kind: 'too-far' });
    } catch {
      setState({ kind: 'failed' });
    }
  }

  return { state, locate, reset: () => setState({ kind: 'idle' }) };
}
