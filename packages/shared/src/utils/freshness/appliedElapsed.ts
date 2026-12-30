import type { JobStatus } from '../../types/job.ts';

export type AppliedSlaTier = 'fresh' | 'normal' | 'followup' | 'ghosting' | 'responded';

export interface AppliedElapsedInfo {
  label: string;
  tier: AppliedSlaTier;
  days: number;
  hours: number;
  responseDays: number | null;
  canCloseAsGhost: boolean;
  isGhostCandidate: boolean;
  appliedAtMs: number;
}

export const FOLLOWUP_WAIT_DAYS = 5;
export const GHOSTING_WAIT_DAYS = 10;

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

export function formatCompactDuration(ms: number): string {
  const safeMs = Math.max(0, ms);
  const mins = Math.floor(safeMs / 60_000);
  if (mins < 1) return '<1 хв';
  if (mins < 60) return `${mins} хв`;

  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours} год`;

  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  if (days < 5 && remHours > 0) return `${days}д ${remHours}г`;
  return `${days}д`;
}

/**
 * Повертає динамічний статус і форматований час очікування після відгуку на вакансію.
 * Повертає null, якщо користувач на вакансію не відгукувався.
 */
export function computeAppliedElapsed(
  job: {
    status: JobStatus;
    appliedAt?: Date | string | number | null;
    firstResponseAt?: Date | string | number | null;
    stageUpdatedAt?: Date | string | number | null;
  },
  nowMs = Date.now()
): AppliedElapsedInfo | null {
  const isAppliedStage =
    job.status === 'applied' || job.status === 'interview' || job.status === 'offer';

  const appliedAtMs =
    toEpochMs(job.appliedAt) ?? (isAppliedStage ? toEpochMs(job.stageUpdatedAt) : null);

  if (!appliedAtMs) return null;

  const firstResponseMs = toEpochMs(job.firstResponseAt);
  const elapsedMs = Math.max(0, nowMs - appliedAtMs);
  const hours = Math.floor(elapsedMs / HOUR_MS);
  const days = Math.floor(elapsedMs / DAY_MS);

  // Якщо вже є перехід у співбесіду чи оффер — показуємо швидкість відповіді (якщо зафіксована)
  if (job.status === 'interview' || job.status === 'offer') {
    if (firstResponseMs && firstResponseMs >= appliedAtMs) {
      const respMs = firstResponseMs - appliedAtMs;
      return {
        label: `Відповіли за ${formatCompactDuration(respMs)}`,
        tier: 'responded',
        days,
        hours,
        responseDays: Math.round((respMs / DAY_MS) * 10) / 10,
        canCloseAsGhost: false,
        isGhostCandidate: false,
        appliedAtMs
      };
    }

    return {
      label: `Відгук · ${formatCompactDuration(elapsedMs)}`,
      tier: 'responded',
      days,
      hours,
      responseDays: null,
      canCloseAsGhost: false,
      isGhostCandidate: false,
      appliedAtMs
    };
  }

  // Активне очікування відповіді після відгуку
  if (job.status === 'applied') {
    if (days >= GHOSTING_WAIT_DAYS) {
      return {
        label: `Тиша · ${days}д`,
        tier: 'ghosting',
        days,
        hours,
        responseDays: null,
        canCloseAsGhost: true,
        isGhostCandidate: true,
        appliedAtMs
      };
    }
    if (days >= FOLLOWUP_WAIT_DAYS) {
      return {
        label: `Чекаю · ${days}д`,
        tier: 'followup',
        days,
        hours,
        responseDays: null,
        canCloseAsGhost: true,
        isGhostCandidate: false,
        appliedAtMs
      };
    }
    if (hours < 48) {
      return {
        label: `Відгук · ${formatCompactDuration(elapsedMs)}`,
        tier: 'fresh',
        days,
        hours,
        responseDays: null,
        canCloseAsGhost: false,
        isGhostCandidate: false,
        appliedAtMs
      };
    }
    return {
      label: `Відгук · ${formatCompactDuration(elapsedMs)}`,
      tier: 'normal',
      days,
      hours,
      responseDays: null,
      canCloseAsGhost: false,
      isGhostCandidate: false,
      appliedAtMs
    };
  }

  // Для відмов / скіпнутих після відгуку
  if (firstResponseMs && firstResponseMs >= appliedAtMs) {
    const respMs = firstResponseMs - appliedAtMs;
    return {
      label: `Відповідь за ${formatCompactDuration(respMs)}`,
      tier: 'normal',
      days,
      hours,
      responseDays: Math.round((respMs / DAY_MS) * 10) / 10,
      canCloseAsGhost: false,
      isGhostCandidate: false,
      appliedAtMs
    };
  }

  return {
    label: `Відгук · ${formatCompactDuration(elapsedMs)}`,
    tier: 'normal',
    days,
    hours,
    responseDays: null,
    canCloseAsGhost: false,
    isGhostCandidate: false,
    appliedAtMs
  };
}
