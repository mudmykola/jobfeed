export type SourceSlug = 'djinni' | 'dou' | 'happymonday' | 'linkedin' | 'manual';

export type ParserType = 'html' | 'browser';

export interface SourceConfig {
  slug: SourceSlug;
  name: string;
  defaultBaseUrl: string;
  parserType: ParserType;
  colorVar: string;
  colorHex: string;
  description: string;
}

export interface SourceRecord {
  id: number;
  slug: SourceSlug;
  name: string;
  baseUrl: string;
  isActive: boolean;
  parserType: ParserType;
  syncIntervalMinutes: number;
  cooldownUntil: Date | null;
  lastSyncedAt: Date | null;
}
