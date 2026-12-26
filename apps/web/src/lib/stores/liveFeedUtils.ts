export interface AutoPullContext {
  pathname: string;
  scrollY: number;
  hasOverlayOpen: boolean;
  isPageHidden: boolean;
}

const RECONNECT_BACKOFF_MS = [2_000, 5_000, 12_000, 30_000] as const;

export function buildLiveWebSocketUrl(locationLike: {
  protocol: string;
  host: string;
  hostname: string;
}): string | null {
  const host = locationLike.hostname.toLowerCase();
  // У локальному vite dev (без workerd) одразу працюємо в A+ fallback без зайвих 503 у консолі
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) {
    return null;
  }
  const wsProtocol = locationLike.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProtocol}//${locationLike.host}/api/live`;
}

export function computeReconnectDelayMs(attempt: number): number {
  const idx = Math.max(0, Math.min(RECONNECT_BACKOFF_MS.length - 1, attempt));
  return RECONNECT_BACKOFF_MS[idx];
}

export function shouldAutoPullNewJobs(ctx: AutoPullContext): boolean {
  if (ctx.isPageHidden) return false;
  if (ctx.pathname !== '/') return false;
  if (ctx.hasOverlayOpen) return false;
  return ctx.scrollY < 80;
}
