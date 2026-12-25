import {
  SAVE_INTENT_PRIORITY,
  type JobStatus,
  type SaveIntent
} from '../../types/job.ts';
import { formatCompactDuration } from './appliedElapsed.ts';

export type SavedAgingTier = 'fresh' | 'aging' | 'expiring';

export interface SavedAgingInfo {
  label: string;
  shortLabel: string;
  tier: SavedAgingTier;
  days: number;
  hours: number;
  isAging: boolean;
  isExpiring: boolean;
  savedAtMs: number;
}

export const SAVED_AGING_WARN_DAYS = 3;
export const SAVED_EXPIRING_DAYS = 7;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function toEpochMs(value: Date | string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  if (value instanceof Date) {
    const t = value.getTime();
    return Number.isFinite(t) && t > 0 ? t : null;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) || parsed <= 0 ? null : parsed;
}

/**
 * Повертає статус протухання для збереженої вакансії (`status === 'saved'`).
 * - 0..2 дні: `fresh`
 * - 3..6 днів: `aging` (пора податися)
 * - >= 7 днів: `expiring` (ймовірно закрита, податися або очистити)
 */
export function computeSavedAging(
  job: {
    status: JobStatus;
    savedAt?: Date | string | number | null;
    stageUpdatedAt?: Date | string | number | null;
    createdAt?: Date | string | number | null;
  },
  nowMs = Date.now()
): SavedAgingInfo | null {
  if (job.status !== 'saved') return null;

  const savedAtMs =
    toEpochMs(job.savedAt) ?? toEpochMs(job.stageUpdatedAt) ?? toEpochMs(job.createdAt);
  if (!savedAtMs) return null;

  const elapsedMs = Math.max(0, nowMs - savedAtMs);
  const hours = Math.floor(elapsedMs / HOUR_MS);
  const days = Math.floor(elapsedMs / DAY_MS);

  if (days >= SAVED_EXPIRING_DAYS) {
    return {
      label: `Протухає · ${days}д`,
      shortLabel: `${days}д`,
      tier: 'expiring',
      days,
      hours,
      isAging: true,
      isExpiring: true,
      savedAtMs
    };
  }

  if (days >= SAVED_AGING_WARN_DAYS) {
    return {
      label: `У черзі · ${days}д`,
      shortLabel: `${days}д`,
      tier: 'aging',
      days,
      hours,
      isAging: true,
      isExpiring: false,
      savedAtMs
    };
  }

  return {
    label: `Збережено · ${formatCompactDuration(elapsedMs)}`,
    shortLabel: formatCompactDuration(elapsedMs),
    tier: 'fresh',
    days,
    hours,
    isAging: false,
    isExpiring: false,
    savedAtMs
  };
}

/**
 * Форматує медіанний час від збереження до відгуку (`Time-to-Apply`) у людиночитаному форматі.
 */
export function formatTimeToApplyHours(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours) || hours < 0) return '—';
  if (hours < 1) {
    const mins = Math.max(1, Math.round(hours * 60));
    return `${mins} хв`;
  }
  if (hours < 36) {
    return `${Math.round(hours)} год`;
  }
  const days = Math.round((hours / 24) * 10) / 10;
  return `${days} дн.`;
}

/**
 * Пріоритетне сортування шортлиста (saved):
 * 1) `top` намір завжди зверху
 * 2) протухаючі (>=7д) та залежані (>=3д) вище за звичайні
 * 3) інший намір (tailor_cv > research > later > none)
 * 4) найсвіжіше збережені / опубліковані
 */
export function compareShortlistPriority(
  a: {
    id: number;
    status: JobStatus;
    saveIntent?: SaveIntent | null;
    savedAt?: Date | string | number | null;
    stageUpdatedAt?: Date | string | number | null;
    publishedAt?: Date | string | number | null;
    createdAt?: Date | string | number | null;
  },
  b: {
    id: number;
    status: JobStatus;
    saveIntent?: SaveIntent | null;
    savedAt?: Date | string | number | null;
    stageUpdatedAt?: Date | string | number | null;
    publishedAt?: Date | string | number | null;
    createdAt?: Date | string | number | null;
  },
  nowMs = Date.now()
): number {
  const aTop = a.saveIntent === 'top' ? 1 : 0;
  const bTop = b.saveIntent === 'top' ? 1 : 0;
  if (bTop !== aTop) return bTop - aTop;

  const agingA = computeSavedAging(a, nowMs);
  const agingB = computeSavedAging(b, nowMs);
  const urgencyA = agingA?.isExpiring ? 2 : agingA?.isAging ? 1 : 0;
  const urgencyB = agingB?.isExpiring ? 2 : agingB?.isAging ? 1 : 0;
  if (urgencyB !== urgencyA) return urgencyB - urgencyA;

  const intentA = a.saveIntent ? (SAVE_INTENT_PRIORITY[a.saveIntent] ?? 0) : 0;
  const intentB = b.saveIntent ? (SAVE_INTENT_PRIORITY[b.saveIntent] ?? 0) : 0;
  if (intentB !== intentA) return intentB - intentA;

  const tsA = agingA?.savedAtMs ?? toEpochMs(a.publishedAt) ?? 0;
  const tsB = agingB?.savedAtMs ?? toEpochMs(b.publishedAt) ?? 0;
  if (tsB !== tsA) return tsB - tsA;

  return b.id - a.id;
}
