import type { ParserType, SourceSlug } from './source.ts';

export interface ScrapeQueueMessage {
  source: SourceSlug;
  page: number;
  url: string;
  parserType: ParserType;
  triggeredBy: 'cron' | 'manual';
  enqueuedAt: number;
}

export type ScrapeRunStatus = 'success' | 'partial' | 'error';

export interface ScrapeRunRecord {
  id: number;
  source: SourceSlug;
  status: ScrapeRunStatus;
  jobsFound: number;
  jobsCreated: number;
  durationMs: number;
  errorMessage: string | null;
  createdAt: Date;
}
