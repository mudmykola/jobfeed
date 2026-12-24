import type { FreshJobStamp, FreshnessLevel, JobStatus } from '../../types/job.ts';
import type { SourceSlug } from '../../types/source.ts';

export const JUST_IN_THRESHOLD_MS = 2 * 60 * 60 * 1000;

export interface UnseenSourceCount {
  source: SourceSlug;
  count: number;
}

export interface UnseenSummary {
  total: number;
  bySource: UnseenSourceCount[];
}

function toEpochMs(value: Date | string | number): number {
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Визначає рівень свіжості картки відносно вотермарки останнього візиту:
 * - 'just-in': знайдена після візиту І молодша за 2 години
 * - 'new': знайдена після візиту, але старіша за 2 години
 * - 'none': переглянута, оброблена або старша за вотермарку
 */
export function getFreshnessLevel(
  job: { id: number; status: JobStatus; createdAt: Date | string | number },
  watermarkMs: number,
  readIds: ReadonlySet<number>,
  nowMs = Date.now()
): FreshnessLevel {
  if (watermarkMs <= 0) return 'none';
  if (job.status !== 'new') return 'none';
  if (readIds.has(job.id)) return 'none';

  const createdMs = toEpochMs(job.createdAt);
  if (createdMs <= watermarkMs) return 'none';

  return nowMs - createdMs <= JUST_IN_THRESHOLD_MS ? 'just-in' : 'new';
}

/**
 * Рахує кількість непрочитаних нових вакансій і розбивку по джерелах
 * (відсортовану за спаданням кількості).
 */
export function summarizeUnseenStamps(
  stamps: readonly FreshJobStamp[],
  watermarkMs: number,
  readIds: ReadonlySet<number>
): UnseenSummary {
  if (watermarkMs <= 0 || stamps.length === 0) {
    return { total: 0, bySource: [] };
  }

  let total = 0;
  const counts = new Map<SourceSlug, number>();

  for (const stamp of stamps) {
    if (stamp.createdAt > watermarkMs && !readIds.has(stamp.id)) {
      total += 1;
      counts.set(stamp.source, (counts.get(stamp.source) ?? 0) + 1);
    }
  }

  const bySource = Array.from(counts.entries())
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count || a.source.localeCompare(b.source));

  return { total, bySource };
}

/**
 * Повертає індекс першої НЕ-нової картки після суцільного блоку нових карток зверху.
 * Якщо зверху немає нових карток або всі картки нові — повертає -1.
 */
export function findFreshBoundaryIndex(
  freshnessLevels: readonly FreshnessLevel[]
): number {
  if (freshnessLevels.length < 2) return -1;
  if (freshnessLevels[0] === 'none') return -1;

  for (let i = 1; i < freshnessLevels.length; i += 1) {
    if (freshnessLevels[i] === 'none') {
      return i;
    }
  }

  return -1;
}
