import {
  createDb,
  runDatabaseGc,
  type DatabaseGcReport,
  type GcPolicy
} from '@jobfeed/db';

export const MAINTENANCE_GC_CRON = '0 3 * * *';

export async function handleMaintenanceGc(
  d1: D1Database,
  options: {
    dryRun?: boolean;
    policy?: Partial<GcPolicy>;
    triggeredBy?: 'cron' | 'manual';
  } = {}
): Promise<DatabaseGcReport> {
  const db = createDb(d1);
  const report = await runDatabaseGc(db, {
    dryRun: options.dryRun ?? true,
    policy: options.policy
  });

  console.log(
    JSON.stringify({
      event: 'jobfeed_gc_completed',
      triggeredBy: options.triggeredBy ?? 'cron',
      dryRun: report.dryRun,
      candidates: report.candidates,
      executed: report.executed,
      durationMs: report.durationMs
    })
  );

  return report;
}
