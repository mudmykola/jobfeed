import type { AnalyticsEventMap, AnalyticsEventName } from './events';

interface WindowWithGtag extends Window {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
}

const GA4_ID_RE = /^G-[A-Z0-9]{6,16}$/;

let bootedMeasurementId: string | null = null;
let scriptScheduled = false;

export function isValidGa4Id(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  return GA4_ID_RE.test(raw.trim().toUpperCase());
}

function isLocalDevelopmentHost(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local');
}

function ensureGtag(): ((...args: unknown[]) => void) | null {
  if (typeof window === 'undefined') return null;
  const win = window as WindowWithGtag;
  win.dataLayer = win.dataLayer || [];
  if (!win.gtag) {
    // Google gtag.js вимагає саме `arguments` у dataLayer, а не звичайний масив
    win.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      win.dataLayer?.push(arguments);
    };
  }
  return win.gtag;
}

function injectGa4Script(measurementId: string) {
  if (typeof document === 'undefined') return;
  const src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  if (document.querySelector(`script[src="${src}"]`)) return;

  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  const firstScript = document.getElementsByTagName('script')[0];
  if (firstScript?.parentNode) {
    firstScript.parentNode.insertBefore(script, firstScript);
  } else {
    document.head.appendChild(script);
  }
}

export function buildGa4Event<K extends AnalyticsEventName>(
  name: K,
  props: AnalyticsEventMap[K],
  origin?: string
): { eventName: string; params: Record<string, unknown> } {
  if (name === 'page_viewed') {
    const viewProps = props as AnalyticsEventMap['page_viewed'];
    const params: Record<string, unknown> = {
      page_path: viewProps.path,
      locale: viewProps.locale,
      theme: viewProps.theme,
      has_profile: viewProps.has_profile,
      has_workspace: viewProps.has_workspace
    };
    if (origin) {
      // Тільки чистий origin + pathname, без query/syncKey
      params.page_location = `${origin.replace(/\/+$/, '')}${viewProps.path}`;
    }
    return { eventName: 'page_view', params };
  }

  return {
    eventName: name,
    params: { ...(props as Record<string, unknown>) }
  };
}

export function initGa4(options: {
  measurementId: string | null | undefined;
  userId?: string | null;
}) {
  if (typeof window === 'undefined' || isLocalDevelopmentHost()) return;
  if (!isValidGa4Id(options.measurementId)) return;

  const cleanId = options.measurementId.trim().toUpperCase();
  const gtag = ensureGtag();
  if (!gtag) return;

  if (!bootedMeasurementId) {
    bootedMeasurementId = cleanId;
    gtag('js', new Date());
    gtag('config', cleanId, {
      // SPA-перегляди відправляємо явно через afterNavigate з очищеним URL (без syncKey)
      send_page_view: false,
      ...(options.userId ? { user_id: options.userId } : {})
    });
  } else if (options.userId) {
    gtag('set', { user_id: options.userId });
  }

  if (scriptScheduled) return;
  scriptScheduled = true;

  // Лінива інжекція в idle-вікні: 0ms впливу на FCP / LCP / TBT
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(() => {
      injectGa4Script(cleanId);
    }, { timeout: 2500 });
  } else {
    window.setTimeout(() => {
      injectGa4Script(cleanId);
    }, 900);
  }
}

export function setGa4User(userId: string | null | undefined) {
  if (!bootedMeasurementId || typeof window === 'undefined') return;
  const gtag = ensureGtag();
  gtag?.('set', { user_id: userId || undefined });
}

export function trackGa4Event<K extends AnalyticsEventName>(
  name: K,
  props: AnalyticsEventMap[K]
) {
  if (!bootedMeasurementId || typeof window === 'undefined') return;
  const gtag = ensureGtag();
  if (!gtag) return;

  const { eventName, params } = buildGa4Event(name, props, window.location.origin);
  gtag('event', eventName, params);
}
