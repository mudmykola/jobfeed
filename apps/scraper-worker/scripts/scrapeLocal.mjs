import { openLocalD1 } from '../../../packages/db/scripts/localD1Adapter.mjs';
import { runDirectScrape } from '../src/handlers/local/runDirectScrape.ts';

const args = new Set(process.argv.slice(2));
const clearExisting = args.has('--clear');
const outputJson = args.has('--json');

const pagesArg = process.argv.find((arg) => arg.startsWith('--pages='));
const pagesPerSource = pagesArg ? Number(pagesArg.split('=')[1]) || 1 : 1;

const sourceArg = process.argv.find((arg) => arg.startsWith('--source='));
const sourceSlug = sourceArg ? sourceArg.split('=')[1]?.trim() || undefined : undefined;

const { d1, sqlite, close } = openLocalD1();

try {
  if (clearExisting) {
    sqlite.exec('DELETE FROM jobs;');
    sqlite.exec('DELETE FROM scrape_runs;');
    sqlite.exec("DELETE FROM sources WHERE slug = 'workua';");
    sqlite.exec("UPDATE sources SET parser_type = 'html', is_active = 1 WHERE slug IN ('djinni', 'dou', 'happymonday', 'linkedin');");
  }

  const summary = await runDirectScrape(d1, {
    pagesPerSource,
    ...(sourceSlug ? { sourceSlug } : {})
  });

  if (outputJson) {
    console.log(JSON.stringify(summary));
  } else {
    console.log(
      `✓ Парсинг завершено: знайдено ${summary.totalFound} вакансій, додано нових: ${summary.totalCreated}.`
    );
    for (const item of summary.results) {
      const errSuffix = item.errorMessage ? ` (${item.errorMessage})` : '';
      console.log(
        `  • ${item.source}: ${item.status} — знайдено ${item.jobsFound}, нових ${item.jobsCreated}, ${item.durationMs}ms${errSuffix}`
      );
    }
  }
} finally {
  close();
}
