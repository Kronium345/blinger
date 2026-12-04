import type { Subscription } from '@/api';

/** Waits between checks: about 30 s in total before telling the member it's still processing. */
export const CONFIRM_DELAYS_MS = [1000, 2000, 4000, 8000, 15000];

type ConfirmDeps = {
  sync: () => Promise<Subscription>;
  get: () => Promise<Subscription>;
  sleep?: (ms: number) => Promise<void>;
  delays?: number[];
};

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * After a store purchase or restore, ask api-blinger to reconcile with RevenueCat, then poll
 * until the server itself reports Plus. The store's word is never enough on its own.
 * Returns the confirmed subscription, or null if the server hasn't confirmed it in time
 * (the purchase is safe; the webhook will land and Plus unlocks then).
 */
export async function confirmPlus({ sync, get, sleep = defaultSleep, delays = CONFIRM_DELAYS_MS }: ConfirmDeps): Promise<Subscription | null> {
  try {
    const first = await sync();
    if (first.plan === 'plus') return first;
  } catch {
    // Sync is rate-limited and may fail; keep polling the read endpoint.
  }
  for (const delay of delays) {
    await sleep(delay);
    try {
      const sub = await get();
      if (sub.plan === 'plus') return sub;
    } catch {
      // Transient: try again on the next tick.
    }
  }
  return null;
}
