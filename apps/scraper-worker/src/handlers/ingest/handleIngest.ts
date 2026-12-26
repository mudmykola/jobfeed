import type { NormalizedJob, SourceSlug } from '@jobfeed/shared';
import { SOURCE_SLUGS } from '@jobfeed/shared';
import { broadcastScrapeRunEvent } from '../../durable/FeedRealtimeHub.ts';
import { getParser } from '../../parsers/core/parserRegistry.ts';
import { requireBearerToken } from '../../services/auth/verifyBearerToken.ts';
import {
  filterNewJobsWithKv,
  markJobsSeenInKv
} from '../../services/deduplication/kvDedupService.ts';
import { saveParsedJobs } from '../../services/storage/saveParsedJobs.ts';

export interface IngestEnv {
  DB: D1Database;
  JOBFEED_DEDUP_KV: KVNamespace;
  FEED_REALTIME_HUB?: DurableObjectNamespace;
  INGEST_TOKEN?: string;
}

interface IngestItemPayload {
  url: string;
  content: string;
}

interface IngestRequestBody {
  source?: string;
  url?: string;
  content?: string;
  items?: IngestItemPayload[];
}

function isValidSourceSlug(value: unknown): value is SourceSlug {
  return typeof value === 'string' && (SOURCE_SLUGS as readonly string[]).includes(value);
}

/**
 * Приймає зовнішній сирий RSS/HTML контент (наприклад, DOU RSS із локального скрипта або GitHub Actions),
 * проганяє через відповідний парсер, KV-дедуплікацію та зберігає вакансії в D1.
 */
export async function handleIngest(request: Request, env: IngestEnv): Promise<Response> {
  const authError = requireBearerToken(request, env.INGEST_TOKEN);
  if (authError) return authError;

  let body: IngestRequestBody;
  try {
    body = (await request.json()) as IngestRequestBody;
  } catch {
    return Response.json({ ok: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (!isValidSourceSlug(body.source)) {
    return Response.json(
      { ok: false, error: `Unsupported source. Expected one of: ${SOURCE_SLUGS.join(', ')}` },
      { status: 400 }
    );
  }

  const parser = getParser(body.source);
  if (!parser) {
    return Response.json(
      { ok: false, error: `Parser for "${body.source}" is not registered` },
      { status: 400 }
    );
  }

  const items: IngestItemPayload[] = [];
  if (Array.isArray(body.items)) {
    for (const item of body.items) {
      if (typeof item?.url === 'string' && typeof item?.content === 'string' && item.content.trim()) {
        items.push({ url: item.url, content: item.content });
      }
    }
  } else if (typeof body.url === 'string' && typeof body.content === 'string' && body.content.trim()) {
    items.push({ url: body.url, content: body.content });
  }

  if (items.length === 0) {
    return Response.json(
      { ok: false, error: 'Payload must contain at least one { url, content } item' },
      { status: 400 }
    );
  }

  const startedAt = Date.now();
  const collected: NormalizedJob[] = [];
  const seenExternalIds = new Set<string>();

  for (const item of items) {
    const parsed = parser.parse(item.content, item.url);
    for (const job of parsed) {
      if (!seenExternalIds.has(job.externalId)) {
        seenExternalIds.add(job.externalId);
        collected.push(job);
      }
    }
  }

  const uniqueJobs = await filterNewJobsWithKv(env.JOBFEED_DEDUP_KV, collected);
  const durationMs = Date.now() - startedAt;

  const saved = await saveParsedJobs({
    d1: env.DB,
    source: body.source,
    jobsFound: collected.length,
    newJobs: uniqueJobs,
    durationMs,
    status: 'success'
  });

  await markJobsSeenInKv(env.JOBFEED_DEDUP_KV, uniqueJobs);
  await broadcastScrapeRunEvent(env.FEED_REALTIME_HUB, {
    type: 'scrape_run',
    source: body.source,
    status: 'success',
    jobsFound: collected.length,
    jobsCreated: saved.jobsCreated,
    durationMs,
    finishedAt: Date.now()
  });

  return Response.json({
    ok: true,
    source: body.source,
    feedsProcessed: items.length,
    jobsFound: collected.length,
    jobsNewCandidates: uniqueJobs.length,
    jobsCreated: saved.jobsCreated,
    durationMs
  });
}
