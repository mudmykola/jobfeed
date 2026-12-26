import type { AnalyticsEventMap, AnalyticsEventName } from './events';
import { pushGtmEvent } from './gtm';

interface QueuedEvent {
  name: AnalyticsEventName;
  props: Record<string, unknown>;
}

type AmplitudeModule = typeof import('@amplitude/analytics-browser');

const MAX_PENDING_EVENTS = 30;
const PROXY_PLACEHOLDER_KEY = 'jobfeed-first-party-proxy';

let isEnabled = false;
let initialized = false;
let loadingStarted = false;
let sdk: AmplitudeModule | null = null;
let currentUserId: string | undefined;
const pendingQueue: QueuedEvent[] = [];

function isLocalDevelopmentHost(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local');
}

function flushPendingQueue() {
  if (!sdk || !initialized) return;
  while (pendingQueue.length > 0) {
    const next = pendingQueue.shift();
    if (!next) break;
    sdk.track(next.name, next.props);
  }
}

async function loadAndBootSdk() {
  if (initialized || !isEnabled || typeof window === 'undefined') return;

  try {
    const mod = await import('@amplitude/analytics-browser');
    mod.init(PROXY_PLACEHOLDER_KEY, currentUserId, {
      serverUrl: `${window.location.origin}/api/telemetry`,
      autocapture: false,
      flushIntervalMillis: 2500,
      flushQueueSize: 15,
      defaultTracking: false
    });
    sdk = mod;
    initialized = true;
    flushPendingQueue();
  } catch {
    // Аналітика ніколи не має ламати застосунок
    pendingQueue.length = 0;
  }
}

export function initAnalytics(options: { enabled: boolean; userId?: string | null }) {
  if (typeof window === 'undefined') return;
  if (!options.enabled || isLocalDevelopmentHost()) {
    isEnabled = false;
    return;
  }

  isEnabled = true;
  currentUserId = options.userId || undefined;

  if (initialized && sdk && currentUserId) {
    sdk.setUserId(currentUserId);
    return;
  }

  if (loadingStarted) return;
  loadingStarted = true;

  // Відкладаємо завантаження SDK до idle, щоб не впливати на FCP / LCP / TBT
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(() => {
      void loadAndBootSdk();
    }, { timeout: 2500 });
  } else {
    window.setTimeout(() => {
      void loadAndBootSdk();
    }, 800);
  }
}

export function setAnalyticsUser(userId: string | null) {
  currentUserId = userId || undefined;
  if (initialized && sdk) {
    sdk.setUserId(currentUserId);
  }
}

export function trackEvent<K extends AnalyticsEventName>(
  name: K,
  props: AnalyticsEventMap[K]
) {
  if (typeof window === 'undefined') return;

  // Дублюємо всі продуктові події в GTM dataLayer (якщо GTM активний), щоб GA4 і Amplitude були 1-в-1
  pushGtmEvent(name, props);

  if (!isEnabled) return;

  if (initialized && sdk) {
    sdk.track(name, props as Record<string, unknown>);
    return;
  }

  if (pendingQueue.length < MAX_PENDING_EVENTS) {
    pendingQueue.push({ name, props: props as Record<string, unknown> });
  }
}
