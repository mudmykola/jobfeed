import type { FreshJobStamp, JobStatus } from '@jobfeed/shared';

const LAST_SEEN_KEY = 'jobfeed_last_seen_at';
const SESSION_WATERMARK_KEY = 'jobfeed_session_watermark';
const READ_IDS_KEY = 'jobfeed_read_ids';
const FIRST_VISIT_LOOKBACK_MS = 6 * 60 * 60 * 1000;
const MAX_READ_IDS = 300;

function toEpochMs(value: Date | string | number): number {
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function loadReadIds(): number[] {
  try {
    const raw = localStorage.getItem(READ_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is number => typeof item === 'number').slice(-MAX_READ_IDS);
  } catch {
    return [];
  }
}

function saveReadIds(ids: number[]) {
  try {
    localStorage.setItem(READ_IDS_KEY, JSON.stringify(ids.slice(-MAX_READ_IDS)));
  } catch {
    // Ігноруємо обмеження приватного режиму / storage quota
  }
}

/**
 * Two-Timestamp Session Snapshot:
 * - localStorage[LAST_SEEN_KEY] зберігає час завершення попереднього візиту.
 * - sessionStorage[SESSION_WATERMARK_KEY] заморожує вотермарку на весь поточний візит,
 *   щоб кліки по фільтрах та F5 не скидали підсвітку нових вакансій.
 * - localStorage[READ_IDS_KEY] м'яко прибирає «зелений туман» із конкретної картки після перегляду.
 */
export function createVisitWatermark() {
  let ready = $state(false);
  let watermarkMs = $state(0);
  let readIdsList = $state<number[]>([]);

  const readIdsSet = $derived(new Set(readIdsList));

  function init() {
    if (typeof window === 'undefined' || ready) return;

    const now = Date.now();
    let frozenWatermark = 0;

    try {
      const sessionRaw = sessionStorage.getItem(SESSION_WATERMARK_KEY);
      const sessionVal = sessionRaw ? Number(sessionRaw) : NaN;
      if (Number.isFinite(sessionVal) && sessionVal > 0) {
        frozenWatermark = sessionVal;
      } else {
        const lastRaw = localStorage.getItem(LAST_SEEN_KEY);
        const lastVal = lastRaw ? Number(lastRaw) : NaN;
        frozenWatermark =
          Number.isFinite(lastVal) && lastVal > 0
            ? lastVal
            : now - FIRST_VISIT_LOOKBACK_MS;
        sessionStorage.setItem(SESSION_WATERMARK_KEY, String(frozenWatermark));
      }

      if (!localStorage.getItem(LAST_SEEN_KEY)) {
        localStorage.setItem(LAST_SEEN_KEY, String(now));
      }
    } catch {
      frozenWatermark = now - FIRST_VISIT_LOOKBACK_MS;
    }

    watermarkMs = frozenWatermark;
    readIdsList = loadReadIds();
    ready = true;
  }

  function isJobNew(job: { id: number; status: JobStatus; createdAt: Date | string | number }): boolean {
    if (!ready || watermarkMs <= 0) return false;
    if (job.status !== 'new') return false;
    if (readIdsSet.has(job.id)) return false;
    return toEpochMs(job.createdAt) > watermarkMs;
  }

  function countUnseen(stamps: FreshJobStamp[]): number {
    if (!ready || watermarkMs <= 0) return 0;
    let total = 0;
    for (const stamp of stamps) {
      if (stamp.createdAt > watermarkMs && !readIdsSet.has(stamp.id)) {
        total += 1;
      }
    }
    return total;
  }

  function markRead(jobId: number) {
    if (!ready || readIdsSet.has(jobId)) return;
    const next = [...readIdsList, jobId].slice(-MAX_READ_IDS);
    readIdsList = next;
    saveReadIds(next);
  }

  function markAllSeen() {
    const now = Date.now();
    watermarkMs = now;
    try {
      localStorage.setItem(LAST_SEEN_KEY, String(now));
      sessionStorage.setItem(SESSION_WATERMARK_KEY, String(now));
    } catch {
      // ignore
    }
  }

  function persistVisitEnd() {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  }

  return {
    get ready() {
      return ready;
    },
    get watermarkMs() {
      return watermarkMs;
    },
    init,
    isJobNew,
    countUnseen,
    markRead,
    markAllSeen,
    persistVisitEnd
  };
}
