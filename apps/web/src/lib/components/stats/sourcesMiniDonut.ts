import { SOURCE_CONFIGS, type SourceSlug } from '@jobfeed/shared';

export interface MiniDonutSegment {
  slug: SourceSlug;
  name: string;
  count: number;
  percent: number;
  dashLength: number;
  dashGap: number;
  dashOffset: number;
  color: string;
}

export const DONUT_RADIUS = 23;
export const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;
const SEGMENT_GAP = 1.6;

export const SOURCE_DONUT_HEX: Record<SourceSlug, string> = {
  djinni: '#0ea5e9',
  dou: '#f97316',
  happymonday: '#eab308',
  linkedin: '#0a66c2',
  manual: '#8b5cf6'
};

export function computeMiniDonutSegments(
  sources: readonly SourceSlug[],
  bySource: Record<SourceSlug, number>,
  total: number
): MiniDonutSegment[] {
  const nonZero = sources
    .map((slug) => ({
      slug,
      name: SOURCE_CONFIGS[slug].name,
      count: Math.max(0, bySource[slug] ?? 0)
    }))
    .filter((item) => item.count > 0);

  if (nonZero.length === 0) return [];

  const sum = nonZero.reduce((acc, item) => acc + item.count, 0);
  const denom = Math.max(1, total, sum);
  const hasMultiple = nonZero.length > 1;
  const gap = hasMultiple ? SEGMENT_GAP : 0;

  let cursor = 0;

  return nonZero.map((item) => {
    const fraction = item.count / sum;
    const rawArc = fraction * DONUT_CIRCUMFERENCE;
    const dashLength = hasMultiple ? Math.max(2, rawArc - gap) : DONUT_CIRCUMFERENCE;
    const dashGap = Math.max(0, DONUT_CIRCUMFERENCE - dashLength);
    const dashOffset = -cursor;
    cursor += rawArc;

    return {
      slug: item.slug,
      name: item.name,
      count: item.count,
      percent: Math.round((item.count / denom) * 100),
      dashLength,
      dashGap,
      dashOffset,
      color: SOURCE_DONUT_HEX[item.slug]
    };
  });
}
