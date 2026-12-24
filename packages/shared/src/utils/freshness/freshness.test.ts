import { describe, expect, it } from 'vitest';
import type { FreshJobStamp } from '../../types/job.ts';
import {
  findFreshBoundaryIndex,
  getFreshnessLevel,
  JUST_IN_THRESHOLD_MS,
  summarizeUnseenStamps
} from './freshness.ts';

describe('freshness helpers', () => {
  const now = 1_750_000_000_000;
  const watermark = now - 6 * 60 * 60 * 1000; // 6h ago

  it('classifies just-in (<2h), new (>2h after watermark), and none correctly', () => {
    const emptyRead = new Set<number>();

    expect(
      getFreshnessLevel(
        { id: 1, status: 'new', createdAt: now - 30 * 60 * 1000 },
        watermark,
        emptyRead,
        now
      )
    ).toBe('just-in');

    expect(
      getFreshnessLevel(
        { id: 2, status: 'new', createdAt: now - JUST_IN_THRESHOLD_MS - 60_000 },
        watermark,
        emptyRead,
        now
      )
    ).toBe('new');

    expect(
      getFreshnessLevel(
        { id: 3, status: 'new', createdAt: watermark - 1_000 },
        watermark,
        emptyRead,
        now
      )
    ).toBe('none');

    expect(
      getFreshnessLevel(
        { id: 4, status: 'saved', createdAt: now - 10_000 },
        watermark,
        emptyRead,
        now
      )
    ).toBe('none');

    expect(
      getFreshnessLevel(
        { id: 5, status: 'new', createdAt: now - 10_000 },
        watermark,
        new Set([5]),
        now
      )
    ).toBe('none');
  });

  it('summarizes unseen stamps grouped by source sorted descending', () => {
    const stamps: FreshJobStamp[] = [
      { id: 1, createdAt: now - 10_000, source: 'dou' },
      { id: 2, createdAt: now - 20_000, source: 'djinni' },
      { id: 3, createdAt: now - 30_000, source: 'djinni' },
      { id: 4, createdAt: now - 40_000, source: 'linkedin' }, // will be marked read
      { id: 5, createdAt: watermark - 5_000, source: 'happymonday' } // older than watermark
    ];

    const summary = summarizeUnseenStamps(stamps, watermark, new Set([4]));
    expect(summary.total).toBe(3);
    expect(summary.bySource).toEqual([
      { source: 'djinni', count: 2 },
      { source: 'dou', count: 1 }
    ]);
  });

  it('finds fresh boundary index only when fresh cards precede older cards', () => {
    expect(findFreshBoundaryIndex(['just-in', 'new', 'none', 'none'])).toBe(2);
    expect(findFreshBoundaryIndex(['new', 'none'])).toBe(1);
    expect(findFreshBoundaryIndex(['just-in', 'new'])).toBe(-1);
    expect(findFreshBoundaryIndex(['none', 'new', 'none'])).toBe(-1);
    expect(findFreshBoundaryIndex(['none'])).toBe(-1);
    expect(findFreshBoundaryIndex([])).toBe(-1);
  });
});
