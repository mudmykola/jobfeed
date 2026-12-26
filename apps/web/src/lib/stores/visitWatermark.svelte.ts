import {
  getFreshnessLevel,
  summarizeUnseenStamps,
  type FreshJobStamp,
  type FreshnessLevel,
  type JobStatus,
  type UnseenSummary
} from '@jobfeed/shared';

export const WATERMARK_COOKIE_NAME = 'jobfeed_watermark';
const LAST_SEEN_KEY = 'jobfeed_last_seen_at';
const SESSION_WATERMARK_KEY = 'jobfeed_session_watermark';
const READ_IDS_KEY = 'jobfeed_read_ids';
const MAX_READ_IDS = 300;
const UNDO_WINDOW_MS = 6_000;

function writeWatermarkCookie(ms: number) {
  if (typeof document === 'undefined' || !Number.isFinite(ms) || ms <= 0) return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${WATERMARK_COOKIE_NAME}=${Math.floor(ms)}; Path=/; Max-Age=2592000; SameSite=Lax${secure}`;
}

export interface MarkAllSeenUndoSnapshot {
  previousWatermarkMs: number;
  markedCount: number;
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
 * - localStorage[READ_IDS_KEY] м'яко прибирає підсвітку з конкретної картки після перегляду.
 * - Підтримує 2 рівні свіжості ('just-in' / 'new'), 6s Undo для «Прочитано»
 *   та крос-вкладкову синхронізацію через window `storage` event.
 */
export function createVisitWatermark(initialWatermarkMs = 0) {
  const hasSsrWatermark = Number.isFinite(initialWatermarkMs) && initialWatermarkMs > 0;
  let ready = $state(hasSsrWatermark);
  let watermarkMs = $state(hasSsrWatermark ? initialWatermarkMs : 0);
  let readIdsList = $state<number[]>([]);
  let undoSnapshot = $state<MarkAllSeenUndoSnapshot | null>(null);
  let undoTimer: ReturnType<typeof setTimeout> | null = null;

  const readIdsSet = $derived(new Set(readIdsList));

  function clearUndoTimer() {
    if (undoTimer !== null) {
      clearTimeout(undoTimer);
      undoTimer = null;
    }
  }

  function init(): () => void {
    if (typeof window === 'undefined') return () => {};

    const now = Date.now();
    let frozenWatermark = hasSsrWatermark ? initialWatermarkMs : 0;

    try {
      const sessionRaw = sessionStorage.getItem(SESSION_WATERMARK_KEY);
      const sessionVal = sessionRaw ? Number(sessionRaw) : NaN;
      if (Number.isFinite(sessionVal) && sessionVal > 0) {
        frozenWatermark = sessionVal;
      } else if (frozenWatermark > 0) {
        sessionStorage.setItem(SESSION_WATERMARK_KEY, String(frozenWatermark));
      } else {
        const lastRaw = localStorage.getItem(LAST_SEEN_KEY);
        const lastVal = lastRaw ? Number(lastRaw) : NaN;
        // На абсолютно першому візиті (гість / Googlebot) ставимо `now`,
        // щоб уникнути пост-гідраційного CLS-стрибка банера JobsFreshBanner.
        frozenWatermark = Number.isFinite(lastVal) && lastVal > 0 ? lastVal : now;
        sessionStorage.setItem(SESSION_WATERMARK_KEY, String(frozenWatermark));
      }

      if (!localStorage.getItem(LAST_SEEN_KEY)) {
        localStorage.setItem(LAST_SEEN_KEY, String(now));
      }
    } catch {
      frozenWatermark = frozenWatermark > 0 ? frozenWatermark : now;
    }

    watermarkMs = frozenWatermark;
    writeWatermarkCookie(frozenWatermark);
    readIdsList = loadReadIds();
    ready = true;

    const handleStorage = (event: StorageEvent) => {
      if (event.key === READ_IDS_KEY) {
        readIdsList = loadReadIds();
      } else if (event.key === LAST_SEEN_KEY && event.newValue) {
        const synced = Number(event.newValue);
        if (Number.isFinite(synced) && synced > watermarkMs) {
          watermarkMs = synced;
          try {
            sessionStorage.setItem(SESSION_WATERMARK_KEY, String(synced));
          } catch {
            // ignore
          }
        }
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      clearUndoTimer();
    };
  }

  function getFreshness(
    job: { id: number; status: JobStatus; createdAt: Date | string | number }
  ): FreshnessLevel {
    if (!ready || watermarkMs <= 0) return 'none';
    return getFreshnessLevel(job, watermarkMs, readIdsSet);
  }

  function isJobNew(
    job: { id: number; status: JobStatus; createdAt: Date | string | number }
  ): boolean {
    return getFreshness(job) !== 'none';
  }

  function summarizeUnseen(stamps: readonly FreshJobStamp[]): UnseenSummary {
    if (!ready || watermarkMs <= 0) return { total: 0, bySource: [] };
    return summarizeUnseenStamps(stamps, watermarkMs, readIdsSet);
  }

  function countUnseen(stamps: FreshJobStamp[]): number {
    return summarizeUnseen(stamps).total;
  }

  function markRead(jobId: number) {
    if (!ready || readIdsSet.has(jobId)) return;
    const next = [...readIdsList, jobId].slice(-MAX_READ_IDS);
    readIdsList = next;
    saveReadIds(next);
  }

  function markAllSeen(markedCount = 0) {
    const previousWatermarkMs = watermarkMs;
    const now = Date.now();
    watermarkMs = now;
    writeWatermarkCookie(now);

    try {
      localStorage.setItem(LAST_SEEN_KEY, String(now));
      sessionStorage.setItem(SESSION_WATERMARK_KEY, String(now));
    } catch {
      // ignore
    }

    clearUndoTimer();
    if (previousWatermarkMs > 0 && markedCount > 0) {
      undoSnapshot = { previousWatermarkMs, markedCount };
      undoTimer = setTimeout(() => {
        undoSnapshot = null;
        undoTimer = null;
      }, UNDO_WINDOW_MS);
    } else {
      undoSnapshot = null;
    }
  }

  function undoMarkAllSeen() {
    if (!undoSnapshot) return;
    const restored = undoSnapshot.previousWatermarkMs;
    clearUndoTimer();
    undoSnapshot = null;
    watermarkMs = restored;
    writeWatermarkCookie(restored);

    try {
      localStorage.setItem(LAST_SEEN_KEY, String(restored));
      sessionStorage.setItem(SESSION_WATERMARK_KEY, String(restored));
    } catch {
      // ignore
    }
  }

  function dismissUndo() {
    clearUndoTimer();
    undoSnapshot = null;
  }

  function persistVisitEnd() {
    if (typeof window === 'undefined') return;
    const now = Date.now();
    writeWatermarkCookie(now);
    try {
      localStorage.setItem(LAST_SEEN_KEY, String(now));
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
    get undoSnapshot() {
      return undoSnapshot;
    },
    init,
    getFreshness,
    isJobNew,
    summarizeUnseen,
    countUnseen,
    markRead,
    markAllSeen,
    undoMarkAllSeen,
    dismissUndo,
    persistVisitEnd
  };
}
