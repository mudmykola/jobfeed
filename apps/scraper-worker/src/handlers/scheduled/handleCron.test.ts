import { describe, expect, it } from 'vitest';
import { shouldDispatchSourceInCron } from './handleCron.ts';

const NOW = new Date('2026-12-24T18:00:00Z').getTime();
const MIN = 60_000;

describe('shouldDispatchSourceInCron', () => {
  it('skips source while auto-cooldown is active', () => {
    const res = shouldDispatchSourceInCron(
      {
        syncIntervalMinutes: 60,
        cooldownUntil: new Date(NOW + 90 * MIN),
        lastSyncedAt: new Date(NOW - 300 * MIN)
      },
      NOW
    );
    expect(res).toEqual({ dispatch: false, reason: 'cooldown' });
  });

  it('respects custom sync interval with 5-minute cron jitter tolerance', () => {
    // 4h interval, synced 2h ago -> skip
    expect(
      shouldDispatchSourceInCron(
        {
          syncIntervalMinutes: 240,
          cooldownUntil: null,
          lastSyncedAt: new Date(NOW - 120 * MIN)
        },
        NOW
      )
    ).toEqual({ dispatch: false, reason: 'interval' });

    // 1h interval, synced 57m ago -> allow (within 5m tolerance)
    expect(
      shouldDispatchSourceInCron(
        {
          syncIntervalMinutes: 60,
          cooldownUntil: null,
          lastSyncedAt: new Date(NOW - 57 * MIN)
        },
        NOW
      )
    ).toEqual({ dispatch: true, reason: 'ready' });

    // Never synced -> allow immediately
    expect(
      shouldDispatchSourceInCron(
        {
          syncIntervalMinutes: 240,
          cooldownUntil: null,
          lastSyncedAt: null
        },
        NOW
      )
    ).toEqual({ dispatch: true, reason: 'ready' });
  });
});
