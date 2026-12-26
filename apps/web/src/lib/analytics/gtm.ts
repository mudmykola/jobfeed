import type { AnalyticsEventMap, AnalyticsEventName } from './events';

interface WindowWithDataLayer extends Window {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
}

const GTM_ID_RE = /^GTM-[A-Z0-9]{4,16}$/;

let bootedContainerId: string | null = null;
let scriptScheduled = false;
let currentUserId: string | undefined;

export function isValidGtmId(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  return GTM_ID_RE.test(raw.trim().toUpperCase());
}

function isLocalDevelopmentHost(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local');
}

function ensureDataLayer(): unknown[] | null {
  if (typeof window === 'undefined') return null;
  const win = window as WindowWithDataLayer;
  win.dataLayer = win.dataLayer || [];
  if (!win.gtag) {
    win.gtag = function gtag(...args: unknown[]) {
      win.dataLayer?.push(args);
    };
  }
  return win.dataLayer;
}

function injectGtmScript(containerId: string) {
  if (typeof document === 'undefined') return;
  const src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}`;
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

export function buildGtmPayload<K extends AnalyticsEventName>(
  name: K,
  props: AnalyticsEventMap[K],
  options: { origin?: string; userId?: string } = {}
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    event: name,
    ...props
  };

  if (options.userId) {
    payload.user_id = options.userId;
  }

  if (name === 'page_viewed') {
    const path = (props as AnalyticsEventMap['page_viewed']).path;
    payload.page_path = path;
    if (options.origin) {
      // Передаємо тільки чистий origin + pathname, без query/syncKey
      payload.page_location = `${options.origin.replace(/\/+$/, '')}${path}`;
    }
  }

  return payload;
}

export function initGtm(options: {
  containerId: string | null | undefined;
  userId?: string | null;
}) {
  if (typeof window === 'undefined' || isLocalDevelopmentHost()) return;
  if (!isValidGtmId(options.containerId)) return;

  const cleanId = options.containerId.trim().toUpperCase();
  currentUserId = options.userId || undefined;

  const dataLayer = ensureDataLayer();
  if (!dataLayer) return;

  if (!bootedContainerId) {
    bootedContainerId = cleanId;
    const win = window as WindowWithDataLayer;
    dataLayer.push({
      'gtm.start': Date.now(),
      event: 'gtm.js',
      ...(currentUserId ? { user_id: currentUserId } : {})
    });
    win.gtag?.('js', new Date());
  }

  if (scriptScheduled) return;
  scriptScheduled = true;

  // Лінива інжекція в idle-вікні: 0ms впливу на FCP / LCP / TBT
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(() => {
      injectGtmScript(cleanId);
    }, { timeout: 2500 });
  } else {
    window.setTimeout(() => {
      injectGtmScript(cleanId);
    }, 900);
  }
}

export function setGtmUser(userId: string | null | undefined) {
  currentUserId = userId || undefined;
  if (!bootedContainerId || typeof window === 'undefined') return;
  const dataLayer = ensureDataLayer();
  dataLayer?.push({ user_id: currentUserId ?? null });
}

export function pushGtmEvent<K extends AnalyticsEventName>(
  name: K,
  props: AnalyticsEventMap[K]
) {
  if (!bootedContainerId || typeof window === 'undefined') return;
  const dataLayer = ensureDataLayer();
  if (!dataLayer) return;

  dataLayer.push(
    buildGtmPayload(name, props, {
      origin: window.location.origin,
      userId: currentUserId
    })
  );
}
