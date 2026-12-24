import type { NormalizedJob, SourceSlug } from '@jobfeed/shared';

const DEDUP_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 днів

export function buildDedupKey(source: SourceSlug, externalId: string): string {
  return `${source}:${externalId}`;
}

/**
 * Рівень 1 дедуплікації (Cloudflare KV):
 * відсіює вже оброблені вакансії до запису в D1.
 */
export async function filterNewJobsWithKv(
  kv: KVNamespace,
  jobs: NormalizedJob[]
): Promise<NormalizedJob[]> {
  if (jobs.length === 0) return [];

  const checks = await Promise.all(
    jobs.map(async (job) => {
      const key = buildDedupKey(job.source, job.externalId);
      const existing = await kv.get(key);
      return { job, isDuplicate: existing !== null };
    })
  );

  return checks.filter((entry) => !entry.isDuplicate).map((entry) => entry.job);
}

export async function markJobsSeenInKv(
  kv: KVNamespace,
  jobs: NormalizedJob[]
): Promise<void> {
  if (jobs.length === 0) return;

  await Promise.all(
    jobs.map((job) =>
      kv.put(buildDedupKey(job.source, job.externalId), '1', {
        expirationTtl: DEDUP_TTL_SECONDS
      })
    )
  );
}
