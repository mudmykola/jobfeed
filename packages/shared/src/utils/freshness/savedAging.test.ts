import { describe, expect, it } from 'vitest';
import {
  compareShortlistPriority,
  computeSavedAging,
  formatTimeToApplyHours
} from './savedAging.ts';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe('savedAging helpers', () => {
  const now = Date.UTC(2026, 11, 25, 18, 0, 0);

  it('computes fresh, aging (>=3d), and expiring (>=7d) tiers only for saved jobs', () => {
    expect(computeSavedAging({ status: 'new', savedAt: now - DAY }, now)).toBeNull();
    expect(computeSavedAging({ status: 'applied', savedAt: now - 5 * DAY }, now)).toBeNull();

    const fresh = computeSavedAging({ status: 'saved', savedAt: now - 5 * HOUR }, now);
    expect(fresh?.tier).toBe('fresh');
    expect(fresh?.isAging).toBe(false);
    expect(fresh?.isExpiring).toBe(false);

    const aging = computeSavedAging({ status: 'saved', savedAt: now - 4 * DAY }, now);
    expect(aging?.tier).toBe('aging');
    expect(aging?.isAging).toBe(true);
    expect(aging?.isExpiring).toBe(false);
    expect(aging?.label).toBe('У черзі · 4д');

    const expiring = computeSavedAging({ status: 'saved', savedAt: now - 8 * DAY }, now);
    expect(expiring?.tier).toBe('expiring');
    expect(expiring?.isAging).toBe(true);
    expect(expiring?.isExpiring).toBe(true);
    expect(expiring?.label).toBe('Протухає · 8д');
  });

  it('formats median time-to-apply hours cleanly', () => {
    expect(formatTimeToApplyHours(null)).toBe('—');
    expect(formatTimeToApplyHours(0.5)).toBe('30 хв');
    expect(formatTimeToApplyHours(14.2)).toBe('14 год');
    expect(formatTimeToApplyHours(48)).toBe('2 дн.');
  });

  it('prioritizes top intent, then expiring/aging bookmarks, then other intents', () => {
    const items = [
      { id: 1, status: 'saved' as const, saveIntent: 'later' as const, savedAt: now - 2 * HOUR },
      { id: 2, status: 'saved' as const, saveIntent: null, savedAt: now - 9 * DAY },
      { id: 3, status: 'saved' as const, saveIntent: 'top' as const, savedAt: now - 1 * HOUR },
      { id: 4, status: 'saved' as const, saveIntent: 'tailor_cv' as const, savedAt: now - 3 * HOUR },
      { id: 5, status: 'saved' as const, saveIntent: 'research' as const, savedAt: now - 4 * DAY }
    ];

    const sortedIds = [...items]
      .sort((a, b) => compareShortlistPriority(a, b, now))
      .map((item) => item.id);

    expect(sortedIds).toEqual([3, 2, 5, 4, 1]);
  });
});
