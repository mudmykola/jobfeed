import { describe, expect, it } from 'vitest';
import { DONUT_CIRCUMFERENCE, computeMiniDonutSegments } from './sourcesMiniDonut';

describe('computeMiniDonutSegments', () => {
  const emptyCounts = {
    djinni: 0,
    dou: 0,
    happymonday: 0,
    linkedin: 0,
    manual: 0
  };

  it('returns empty list when there are no jobs', () => {
    expect(computeMiniDonutSegments(['djinni', 'dou', 'happymonday', 'linkedin'], emptyCounts, 0)).toEqual([]);
  });

  it('renders a full closed ring with zero gap when only one source has jobs', () => {
    const segs = computeMiniDonutSegments(
      ['djinni', 'dou', 'happymonday', 'linkedin'],
      { ...emptyCounts, djinni: 42 },
      42
    );
    expect(segs).toHaveLength(1);
    expect(segs[0].slug).toBe('djinni');
    expect(segs[0].percent).toBe(100);
    expect(segs[0].dashLength).toBeCloseTo(DONUT_CIRCUMFERENCE, 4);
    expect(segs[0].dashGap).toBe(0);
    expect(segs[0].dashOffset).toBe(-0);
  });

  it('distributes arc lengths and negative offsets monotonically across multiple sources', () => {
    const segs = computeMiniDonutSegments(
      ['djinni', 'dou', 'happymonday', 'linkedin'],
      { ...emptyCounts, djinni: 50, dou: 30, linkedin: 20 },
      100
    );
    expect(segs).toHaveLength(3);
    expect(segs.map((s) => s.percent)).toEqual([50, 30, 20]);
    expect(segs[0].dashOffset).toBe(-0);
    expect(segs[1].dashOffset).toBeCloseTo(-DONUT_CIRCUMFERENCE * 0.5, 4);
    expect(segs[2].dashOffset).toBeCloseTo(-DONUT_CIRCUMFERENCE * 0.8, 4);
  });
});
