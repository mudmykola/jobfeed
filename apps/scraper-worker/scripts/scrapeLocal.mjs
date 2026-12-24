import { openLocalD1 } from '../../../packages/db/scripts/localD1Adapter.mjs';
import { runDirectScrape } from '../src/handlers/local/runDirectScrape.ts';

const args = new Set(process.argv.slice(2));
const clearExisting = args.has('--clear');
const outputJson = args.has('--json');

const pagesArg = process.argv.find((arg) => arg.startsWith('--pages='));
const pagesPerSource = pagesArg ? Number(pagesArg.split('=')[1]) || 1 : 1;

const { d1, sqlite, close } = openLocalD1();

try {
  if (clearExisting) {
    sqlite.exec('DELETE FROM jobs;');
    sqlite.exec('DELETE FROM scrape_runs;');
    // LinkedIn потребує Browser Rendering, тому при --clear лишаємо активними Djinni та DOU.
    sqlite.exec("UPDATE sources SET is_active = 0 WHERE slug = 'linkedin';");
    sqlite.exec("DELETE FROM sources WHERE slug = 'workua';");
    sqlite.exec("UPDATE sources SET is_active = 1 WHERE slug IN ('djinni', 'dou');");
  }

  const summary = await runDirectScrape(d1, { pagesPerSource });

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
