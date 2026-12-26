import { invalidateAll } from '$app/navigation';
import {
  parseRealtimeServerMessage,
  type RealtimeScrapeRunEvent,
  type ScrapeRunStatus,
  type SourceSlug
} from '@jobfeed/shared';
import {
  buildLiveWebSocketUrl,
  computeReconnectDelayMs,
  shouldAutoPullNewJobs
} from './liveFeedUtils';

export type LiveTransportMode = 'websocket' | 'connecting' | 'fallback';

const WS_PING_INTERVAL_MS = 45_000;
const TAB_RETURN_MIN_AWAY_MS = 2 * 60_000;
const FALLBACK_POLL_INTERVAL_MS = 3 * 60_000;
const AUTO_PULL_BADGE_TTL_MS = 6_500;

interface SyncGuardSnapshot {
  pathname: string;
  hasOverlayOpen: boolean;
}

class LiveFeedController {
  transport = $state<LiveTransportMode>('fallback');
  connectedClients = $state(0);

  isSyncing = $state(false);
  syncCompleted = $state(0);
  syncExpected = $state(0);
  activeSource = $state<SourceSlug | null>(null);

  lastRunAtMs = $state<number | null>(null);
  lastRunStatus = $state<ScrapeRunStatus | null>(null);

  pendingNewJobs = $state(0);
  justAutoPulledCount = $state(0);
  pullingPending = $state(false);

  private subscribers = 0;
  private socket: WebSocket | null = null;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private fallbackTimer: ReturnType<typeof setInterval> | null = null;
  private autoPullBadgeTimer: ReturnType<typeof setTimeout> | null = null;
  private hiddenSinceMs: number | null = null;
  private lastCheckedSinceMs = Date.now();
  private guardProvider: (() => SyncGuardSnapshot) | null = null;
  private visibilityListener: (() => void) | null = null;
  private isApplyingPull = false;

  get isWebSocketLive(): boolean {
    return this.transport === 'websocket';
  }

  registerGuard(provider: () => SyncGuardSnapshot): () => void {
    this.guardProvider = provider;
    return () => {
      if (this.guardProvider === provider) {
        this.guardProvider = null;
      }
    };
  }

  hydrateFromServerStats(lastRunAt: Date | string | null, status: ScrapeRunStatus | null): void {
    if (!lastRunAt) return;
    const ms = lastRunAt instanceof Date ? lastRunAt.getTime() : new Date(lastRunAt).getTime();
    if (!Number.isFinite(ms)) return;
    if (this.lastRunAtMs === null || ms > this.lastRunAtMs) {
      this.lastRunAtMs = ms;
      this.lastRunStatus = status;
      this.lastCheckedSinceMs = Math.max(this.lastCheckedSinceMs, ms);
    }
  }

  reportManualSyncState(next: {
    syncing: boolean;
    completed?: number;
    expected?: number;
    lastSource?: SourceSlug | null;
    finishedStatus?: ScrapeRunStatus | null;
    createdCount?: number;
  }): void {
    this.isSyncing = next.syncing;
    if (next.completed !== undefined) this.syncCompleted = next.completed;
    if (next.expected !== undefined) this.syncExpected = next.expected;
    if (next.lastSource !== undefined) this.activeSource = next.lastSource;

    if (!next.syncing) {
      const now = Date.now();
      this.lastRunAtMs = now;
      this.lastCheckedSinceMs = now;
      if (next.finishedStatus) {
        this.lastRunStatus = next.finishedStatus;
      }
      this.pendingNewJobs = 0;
      if ((next.createdCount ?? 0) > 0) {
        this.flashAutoPulled(next.createdCount ?? 0);
      }
    }
  }

  triggerSync(): void {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('jobfeed:trigger-sync'));
  }

  async applyPendingJobs(options: { scrollToTop?: boolean } = {}): Promise<void> {
    if (this.isApplyingPull) return;
    this.isApplyingPull = true;
    this.pullingPending = true;
    const appliedCount = this.pendingNewJobs;
    try {
      await invalidateAll();
      this.pendingNewJobs = 0;
      if (appliedCount > 0) {
        this.flashAutoPulled(appliedCount);
      }
      if (options.scrollToTop && typeof window !== 'undefined') {
        const el = document.getElementById('jobs-feed-top');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    } finally {
      this.isApplyingPull = false;
      this.pullingPending = false;
    }
  }

  mount(): () => void {
    if (typeof window === 'undefined') return () => {};

    this.subscribers += 1;
    if (this.subscribers === 1) {
      this.startLifecycle();
    }

    return () => {
      this.subscribers = Math.max(0, this.subscribers - 1);
      if (this.subscribers === 0) {
        this.stopLifecycle();
      }
    };
  }

  private startLifecycle(): void {
    this.lastCheckedSinceMs = Math.max(this.lastCheckedSinceMs, this.lastRunAtMs ?? Date.now());
    this.connectWebSocketIfSupported();

    this.visibilityListener = () => {
      if (document.visibilityState === 'hidden') {
        this.hiddenSinceMs = Date.now();
        return;
      }

      const awayMs = this.hiddenSinceMs ? Date.now() - this.hiddenSinceMs : 0;
      this.hiddenSinceMs = null;

      if (this.transport !== 'websocket') {
        this.connectWebSocketIfSupported();
      }

      if (awayMs >= TAB_RETURN_MIN_AWAY_MS) {
        void this.checkServerForMissedRuns();
      }
    };

    document.addEventListener('visibilitychange', this.visibilityListener);

    // Мʼякий fallback-heartbeat (тільки на видимій вкладці й коли WebSocket не активний)
    this.fallbackTimer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (this.transport === 'websocket' || this.isSyncing) return;
      void this.checkServerForMissedRuns();
    }, FALLBACK_POLL_INTERVAL_MS);
  }

  private stopLifecycle(): void {
    if (this.visibilityListener) {
      document.removeEventListener('visibilitychange', this.visibilityListener);
      this.visibilityListener = null;
    }
    if (this.fallbackTimer) {
      clearInterval(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.autoPullBadgeTimer) {
      clearTimeout(this.autoPullBadgeTimer);
      this.autoPullBadgeTimer = null;
    }
    this.closeSocket();
  }

  private connectWebSocketIfSupported(): void {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const wsUrl = buildLiveWebSocketUrl(window.location);
    if (!wsUrl) {
      this.transport = 'fallback';
      return;
    }

    this.clearReconnectTimer();
    this.transport = 'connecting';

    try {
      const ws = new WebSocket(wsUrl);
      this.socket = ws;

      ws.addEventListener('open', () => {
        if (this.socket !== ws) return;
        this.transport = 'websocket';
        this.reconnectAttempt = 0;
        this.startPingLoop(ws);
      });

      ws.addEventListener('message', (event) => {
        if (this.socket !== ws || typeof event.data !== 'string') return;
        if (event.data === 'pong') return;
        const parsed = parseRealtimeServerMessage(event.data);
        if (!parsed) return;

        if (parsed.type === 'connected') {
          this.connectedClients = parsed.connectedClients;
          if (parsed.lastEvent && (!this.lastRunAtMs || parsed.lastEvent.finishedAt > this.lastRunAtMs)) {
            this.lastRunAtMs = parsed.lastEvent.finishedAt;
            this.lastRunStatus = parsed.lastEvent.status;
          }
          return;
        }

        void this.handleIncomingScrapeRun(parsed);
      });

      ws.addEventListener('close', () => {
        if (this.socket !== ws) return;
        this.cleanupSocketTimers();
        this.socket = null;
        this.transport = 'fallback';
        this.scheduleReconnect();
      });

      ws.addEventListener('error', () => {
        // Браузер одразу викличе close після error
      });
    } catch {
      this.transport = 'fallback';
      this.scheduleReconnect();
    }
  }

  private startPingLoop(ws: WebSocket): void {
    this.cleanupSocketTimers();
    this.pingTimer = setInterval(() => {
      if (this.socket !== ws || ws.readyState !== WebSocket.OPEN) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      try {
        // Відповідається Durable Object auto-response без пробудження з hibernation
        ws.send('ping');
      } catch {
        // Ігноруємо помилку запису
      }
    }, WS_PING_INTERVAL_MS);
  }

  private scheduleReconnect(): void {
    if (this.subscribers === 0) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

    this.clearReconnectTimer();
    const delayMs = computeReconnectDelayMs(this.reconnectAttempt);
    this.reconnectAttempt += 1;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.subscribers > 0 && document.visibilityState === 'visible') {
        this.connectWebSocketIfSupported();
      }
    }, delayMs);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private cleanupSocketTimers(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private closeSocket(): void {
    this.clearReconnectTimer();
    this.cleanupSocketTimers();
    if (this.socket) {
      try {
        this.socket.close(1000, 'Unmount');
      } catch {
        // Ігноруємо
      }
      this.socket = null;
    }
  }

  private async handleIncomingScrapeRun(event: RealtimeScrapeRunEvent): Promise<void> {
    this.lastRunAtMs = Math.max(this.lastRunAtMs ?? 0, event.finishedAt);
    this.lastCheckedSinceMs = Math.max(this.lastCheckedSinceMs, event.finishedAt);
    this.lastRunStatus = event.status;
    this.activeSource = event.source;

    // Якщо користувач сам щойно запустив ручний sync у HeaderSyncButton, він сам зробить invalidateAll() на фініші
    if (this.isSyncing) return;

    if (event.jobsCreated <= 0) return;

    await this.handleNewJobsDiscovered(event.jobsCreated);
  }

  private async checkServerForMissedRuns(): Promise<void> {
    if (this.isSyncing || typeof fetch === 'undefined') return;
    const since = Math.max(0, this.lastCheckedSinceMs - 2_000);

    try {
      const res = await fetch(`/api/sync?since=${since}`);
      if (!res.ok) return;

      const data = (await res.json()) as {
        runs?: Array<{
          source: SourceSlug;
          status: ScrapeRunStatus;
          jobsFound: number;
          jobsCreated: number;
        }>;
        totalCreated?: number;
      };

      const runs = data.runs ?? [];
      if (runs.length === 0) return;

      const now = Date.now();
      this.lastRunAtMs = now;
      this.lastCheckedSinceMs = now;
      this.lastRunStatus = runs[0]?.status ?? this.lastRunStatus;
      this.activeSource = runs[0]?.source ?? this.activeSource;

      const created = data.totalCreated ?? 0;
      if (created > 0) {
        await this.handleNewJobsDiscovered(created);
      }
    } catch {
      // Фонова перевірка не має турбувати користувача
    }
  }

  private async handleNewJobsDiscovered(createdCount: number): Promise<void> {
    if (typeof window === 'undefined') return;
    const guard = this.guardProvider?.();
    const canAutoPull = shouldAutoPullNewJobs({
      pathname: guard?.pathname ?? window.location.pathname,
      scrollY: window.scrollY,
      hasOverlayOpen: guard?.hasOverlayOpen ?? false,
      isPageHidden: document.visibilityState === 'hidden'
    });

    if (canAutoPull && !this.isApplyingPull) {
      this.isApplyingPull = true;
      try {
        await invalidateAll();
        this.pendingNewJobs = 0;
        this.flashAutoPulled(createdCount);
      } finally {
        this.isApplyingPull = false;
      }
      return;
    }

    this.pendingNewJobs += createdCount;
  }

  private flashAutoPulled(count: number): void {
    this.justAutoPulledCount = count;
    if (this.autoPullBadgeTimer) {
      clearTimeout(this.autoPullBadgeTimer);
    }
    this.autoPullBadgeTimer = setTimeout(() => {
      this.justAutoPulledCount = 0;
      this.autoPullBadgeTimer = null;
    }, AUTO_PULL_BADGE_TTL_MS);
  }
}

export const liveFeed = new LiveFeedController();
