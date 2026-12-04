import type { Subscription } from '@/api';

export const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : null;

/**
 * One line describing the plan, in plain words. `unavailable` means the server answered
 * 503 PREMIUM_STATE_UNAVAILABLE: Plus can't be confirmed right now, free features carry on.
 */
export function statusLine(sub: Subscription | null, { unavailable = false }: { unavailable?: boolean } = {}): string {
  if (unavailable) return 'We couldn’t check your membership just now. Free features work as normal.';
  if (!sub) return 'Checking your membership…';
  const date = formatDate(sub.expiresAt);
  switch (sub.state) {
    case 'active':
      if (sub.willRenew === false) return date ? `Blinger Plus until ${date} · won’t renew` : 'Blinger Plus · won’t renew';
      return date ? `Blinger Plus · renews on ${date}` : 'Blinger Plus';
    case 'grace_period':
    case 'billing_issue':
      return 'Blinger Plus · payment problem';
    case 'expired':
      return date ? `Blinger Free · Plus ended on ${date}` : 'Blinger Free';
    default:
      return 'Blinger Free';
  }
}
