import { SOURCE_SLUGS } from '../constants/sources.ts';
import type { ScrapeRunStatus } from './queue.ts';
import type { SourceSlug } from './source.ts';

export interface RealtimeScrapeRunEvent {
  type: 'scrape_run';
  source: SourceSlug;
  status: ScrapeRunStatus;
  jobsFound: number;
  jobsCreated: number;
  durationMs: number;
  finishedAt: number;
}

export interface RealtimeConnectedEvent {
  type: 'connected';
  connectedClients: number;
  lastEvent: RealtimeScrapeRunEvent | null;
  serverTime: number;
}

export type RealtimeServerMessage = RealtimeConnectedEvent | RealtimeScrapeRunEvent;

const VALID_RUN_STATUSES = new Set<string>(['success', 'partial', 'error']);
const VALID_SOURCES = new Set<string>(SOURCE_SLUGS);

function isValidScrapeRunEvent(raw: unknown): raw is RealtimeScrapeRunEvent {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    obj.type === 'scrape_run' &&
    typeof obj.source === 'string' &&
    VALID_SOURCES.has(obj.source) &&
    typeof obj.status === 'string' &&
    VALID_RUN_STATUSES.has(obj.status) &&
    typeof obj.jobsFound === 'number' &&
    Number.isFinite(obj.jobsFound) &&
    typeof obj.jobsCreated === 'number' &&
    Number.isFinite(obj.jobsCreated) &&
    typeof obj.durationMs === 'number' &&
    Number.isFinite(obj.durationMs) &&
    typeof obj.finishedAt === 'number' &&
    Number.isFinite(obj.finishedAt)
  );
}

export function parseRealtimeServerMessage(raw: string): RealtimeServerMessage | null {
  if (!raw || raw.length > 8_192) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as Record<string, unknown>;

  if (obj.type === 'scrape_run') {
    return isValidScrapeRunEvent(obj) ? obj : null;
  }

  if (
    obj.type === 'connected' &&
    typeof obj.connectedClients === 'number' &&
    Number.isFinite(obj.connectedClients) &&
    typeof obj.serverTime === 'number' &&
    Number.isFinite(obj.serverTime)
  ) {
    const lastEvent = obj.lastEvent === null ? null : isValidScrapeRunEvent(obj.lastEvent) ? obj.lastEvent : null;
    return {
      type: 'connected',
      connectedClients: obj.connectedClients,
      lastEvent,
      serverTime: obj.serverTime
    };
  }

  return null;
}
