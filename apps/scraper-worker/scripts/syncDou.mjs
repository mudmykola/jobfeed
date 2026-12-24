import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');

const DEFAULT_DOU_FEEDS = [
  'https://jobs.dou.ua/vacancies/feeds/?search=Vue',
  'https://jobs.dou.ua/vacancies/feeds/?search=Nuxt',
  'https://jobs.dou.ua/vacancies/feeds/?search=Shopify',
  'https://jobs.dou.ua/vacancies/feeds/?search=Liquid',
  'https://jobs.dou.ua/vacancies/feeds/?category=Front+End&remote'
];

function loadDotEnv(filePath) {
  if (!existsSync(filePath)) return;
  const raw = readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadDotEnv(path.join(repoRoot, '.env'));

const ingestUrl = process.env.JOBFEED_INGEST_URL?.trim();
const ingestToken = process.env.INGEST_TOKEN?.trim();

if (!ingestUrl || !ingestToken) {
  console.error('❌ Set JOBFEED_INGEST_URL and INGEST_TOKEN in .env or environment variables.');
  process.exit(1);
}

const feeds = process.env.DOU_RSS_URLS
  ? process.env.DOU_RSS_URLS.split(/[\r\n,]+/)
      .map((item) => item.trim())
      .filter((item) => /^https?:\/\//i.test(item))
  : DEFAULT_DOU_FEEDS;

async function fetchRss(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'JobFeed-RSS-Reader/1.0',
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
        'Accept-Language': 'uk-UA,uk;q=0.9,en-US;q=0.8,en;q=0.7'
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} for ${url}`);
    }

    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

async function main() {
  const items = [];
  const errors = [];

  for (const url of feeds) {
    try {
      const content = await fetchRss(url);
      items.push({ url, content });
      console.log(`✓ Fetched ${url} (${content.length} bytes)`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(msg);
      console.error(`✗ Failed ${url}: ${msg}`);
    }
  }

  if (items.length === 0) {
    console.error('❌ No DOU RSS feeds could be fetched.');
    process.exit(1);
  }

  const response = await fetch(ingestUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ingestToken}`
    },
    body: JSON.stringify({
      source: 'dou',
      items
    })
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok) {
    console.error(`❌ Ingest failed (HTTP ${response.status}):`, payload);
    process.exit(1);
  }

  console.log(
    `✅ DOU RSS synced: ${payload.feedsProcessed} feeds -> ${payload.jobsFound} found, ${payload.jobsCreated} new (${payload.durationMs} ms)`
  );

  if (errors.length > 0) {
    console.warn(`⚠️ Partial feed warnings: ${errors.join('; ')}`);
  }
}

main().catch((err) => {
  console.error('❌ Unexpected syncDou error:', err);
  process.exit(1);
});
