import type { SourceSlug } from '@jobfeed/shared';
import { DjinniParser } from '../djinni/DjinniParser.ts';
import { DouParser } from '../dou/DouParser.ts';
import { HappyMondayParser } from '../happymonday/HappyMondayParser.ts';
import { LinkedInParser } from '../linkedin/LinkedInParser.ts';
import type { BaseParser } from './BaseParser.ts';

const registry: Partial<Record<SourceSlug, BaseParser>> = {
  djinni: new DjinniParser(),
  dou: new DouParser(),
  happymonday: new HappyMondayParser(),
  linkedin: new LinkedInParser()
};

export function getParser(source: SourceSlug): BaseParser | null {
  return registry[source] ?? null;
}

export function getRegisteredParserSlugs(): SourceSlug[] {
  return Object.keys(registry) as SourceSlug[];
}
