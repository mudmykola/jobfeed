import { browser } from '$app/environment';
import { sanitizeTrackerUiPrefs, type TrackerUiPrefs } from '@jobfeed/shared';

const STORAGE_KEY = 'jobfeed_tracker_prefs';
const COOKIE_NAME = 'jobfeed_tracker_prefs';

let prefsState = $state<TrackerUiPrefs>({});
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let pendingPatch: TrackerUiPrefs = {};

function readLocalPrefs(): TrackerUiPrefs {
  if (!browser) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return sanitizeTrackerUiPrefs(JSON.parse(raw));
  } catch {
    return {};
  }
}

function writeClientPersistence(next: TrackerUiPrefs): void {
  if (!browser) return;
  const serialized = JSON.stringify(next);
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors
  }
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${COOKIE_NAME}=${encodeURIComponent(serialized)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie errors
  }
}

function scheduleServerSync(patch: TrackerUiPrefs): void {
  if (!browser) return;
  pendingPatch = { ...pendingPatch, ...patch };
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    const payload = pendingPatch;
    pendingPatch = {};
    syncTimer = null;
    void fetch('/api/tracker/prefs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(() => undefined);
  }, 350);
}

export const trackerPrefs = {
  get current(): TrackerUiPrefs {
    return prefsState;
  },
  hydrate(serverPrefs: TrackerUiPrefs | undefined): void {
    const local = readLocalPrefs();
    prefsState = sanitizeTrackerUiPrefs({ ...local, ...(serverPrefs ?? {}) });
  },
  update(patch: Partial<TrackerUiPrefs>): void {
    const cleanPatch = sanitizeTrackerUiPrefs(patch);
    const next = { ...prefsState, ...cleanPatch };
    prefsState = next;
    writeClientPersistence(next);
    scheduleServerSync(cleanPatch);
  }
};
