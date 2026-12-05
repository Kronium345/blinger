import type { ChatMessage } from '@/api';

import { badgeText, dayLabel, mergeMessages, sentence, showCounter, startsNewDay, visiblePending } from '../chat-logic';

const msg = (id: string, sentAt: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  from: 'them',
  body: id,
  sentAt,
  ...extra,
});

describe('chat logic', () => {
  it('merges without duplicates, newest first', () => {
    const a = msg('a', '2026-12-04T10:00:00Z');
    const b = msg('b', '2026-12-04T10:01:00Z');
    const c = msg('c', '2026-12-04T10:02:00Z');
    expect(mergeMessages([b, a], [c, b]).map((m) => m.id)).toEqual(['c', 'b', 'a']);
    expect(mergeMessages([b, a], [])).toEqual([b, a]);
  });

  it('drops a pending message once the server has it', () => {
    const pending = [
      { clientId: 'one', body: 'Hi', status: 'sending' as const, createdAt: 1 },
      { clientId: 'two', body: 'Hey', status: 'failed' as const, createdAt: 2 },
    ];
    const items = [msg('x', '2026-12-04T10:00:00Z', { from: 'me', clientId: 'one' })];
    expect(visiblePending(pending, items).map((p) => p.clientId)).toEqual(['two']);
  });

  it('labels days and spots day changes', () => {
    const now = new Date(2026, 11, 4, 15, 0);
    expect(dayLabel(new Date(2026, 11, 4, 9, 0).toISOString(), now)).toBe('Today');
    expect(dayLabel(new Date(2026, 11, 3, 23, 0).toISOString(), now)).toBe('Yesterday');
    expect(startsNewDay(new Date(2026, 11, 4, 9).toISOString(), new Date(2026, 11, 3, 9).toISOString())).toBe(true);
    expect(startsNewDay(new Date(2026, 11, 4, 9).toISOString(), new Date(2026, 11, 4, 8).toISOString())).toBe(false);
    expect(startsNewDay(new Date(2026, 11, 4, 9).toISOString(), undefined)).toBe(true);
  });

  it('shows the counter near the limit and caps the badge', () => {
    expect(showCounter(899, 1000)).toBe(false);
    expect(showCounter(900, 1000)).toBe(true);
    expect(badgeText(0)).toBeNull();
    expect(badgeText(3)).toBe('3');
    expect(badgeText(12)).toBe('9+');
  });

  it('ends spoken labels with one full stop', () => {
    expect(sentence('Asking for a friend (me).')).toBe('Asking for a friend (me).');
    expect(sentence('Hi')).toBe('Hi.');
    expect(sentence('Really?')).toBe('Really?');
  });
});
