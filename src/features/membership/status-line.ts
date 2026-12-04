import type { Subscription } from '@/api';

export const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : null;

/** One line describing the plan, in plain words. */
export function statusLine(sub: Subscription | null): string {
  if (!sub) return 'Checking your membership…';
  const date = formatDate(sub.expiresAt);
  switch (sub.state) {
    case 'active':
      return date ? `Blinger Plus · renews on ${date}` : 'Blinger Plus';
    case 'cancelled':
      return date ? `Blinger Plus until ${date} · won’t renew` : 'Blinger Plus · won’t renew';
    case 'grace':
    case 'billing_issue':
      return 'Blinger Plus · payment problem';
    case 'expired':
      return date ? `Blinger Free · Plus ended on ${date}` : 'Blinger Free';
    case 'unknown':
      return 'We couldn’t check your membership just now. Free features work as normal.';
    default:
      return 'Blinger Free';
  }
}
