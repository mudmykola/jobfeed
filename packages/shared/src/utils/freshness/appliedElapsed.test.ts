import { describe, expect, it } from 'vitest';
import { computeAppliedElapsed, formatCompactDuration } from './appliedElapsed.ts';

describe('appliedElapsed helpers', () => {
  const now = Date.UTC(2026, 11, 25, 12, 0, 0);
  const HOUR = 60 * 60 * 1000;
  const DAY = 24 * HOUR;

  it('formats compact durations across minutes, hours, and days', () => {
    expect(formatCompactDuration(30_000)).toBe('<1 хв');
    expect(formatCompactDuration(25 * 60_000)).toBe('25 хв');
    expect(formatCompactDuration(14 * HOUR)).toBe('14 год');
    expect(formatCompactDuration(3 * DAY + 5 * HOUR)).toBe('3д 5г');
    expect(formatCompactDuration(8 * DAY + 4 * HOUR)).toBe('8д');
  });

  it('classifies SLA tiers for active applied jobs (fresh -> normal -> followup -> ghosting)', () => {
    expect(
      computeAppliedElapsed({ status: 'new', appliedAt: null }, now)
    ).toBeNull();

    const fresh = computeAppliedElapsed({ status: 'applied', appliedAt: now - 40 * 60_000 }, now);
    expect(fresh?.tier).toBe('fresh');
    expect(fresh?.label).toBe('Відгук · 40 хв');

    const normal = computeAppliedElapsed({ status: 'applied', appliedAt: now - 3 * DAY - 2 * HOUR }, now);
    expect(normal?.tier).toBe('normal');
    expect(normal?.label).toBe('Відгук · 3д 2г');
    expect(normal?.canCloseAsGhost).toBe(false);

    const followup = computeAppliedElapsed({ status: 'applied', appliedAt: now - 6 * DAY }, now);
    expect(followup?.tier).toBe('followup');
    expect(followup?.label).toBe('Чекаю · 6д');
    expect(followup?.canCloseAsGhost).toBe(true);
    expect(followup?.isGhostCandidate).toBe(false);

    const ghost = computeAppliedElapsed({ status: 'applied', appliedAt: now - 12 * DAY }, now);
    expect(ghost?.tier).toBe('ghosting');
    expect(ghost?.label).toBe('Тиша · 12д');
    expect(ghost?.canCloseAsGhost).toBe(true);
    expect(ghost?.isGhostCandidate).toBe(true);
  });

  it('computes response time for interview/offer jobs when firstResponseAt is recorded', () => {
    const res = computeAppliedElapsed(
      {
        status: 'interview',
        appliedAt: now - 5 * DAY,
        firstResponseAt: now - 3 * DAY
      },
      now
    );

    expect(res?.tier).toBe('responded');
    expect(res?.responseDays).toBe(2);
    expect(res?.label).toBe('Відповіли за 2д');
  });
});
