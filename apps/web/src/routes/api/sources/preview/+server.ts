import { SOURCE_SLUGS, type SourceSlug } from '@jobfeed/shared';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const ALLOWED_HOSTS: Record<SourceSlug, readonly string[]> = {
  djinni: ['djinni.co', 'www.djinni.co'],
  dou: ['jobs.dou.ua', 'dou.ua'],
  happymonday: ['happymonday.jobs', 'www.happymonday.jobs', 'happymonday.ua', 'www.happymonday.ua'],
  linkedin: ['www.linkedin.com', 'linkedin.com'],
  manual: ['t.me']
};

function estimateListingsCount(slug: SourceSlug, body: string): number {
  if (slug === 'djinni') {
    return (body.match(/\/jobs\/\d+/g) ?? []).length;
  }
  if (slug === 'dou') {
    return (body.match(/<item>/gi) ?? body.match(/vacancies\/\d+/g) ?? []).length;
  }
  if (slug === 'happymonday') {
    return (body.match(/\/jobs\/[a-z0-9-]+/gi) ?? []).length;
  }
  if (slug === 'linkedin') {
    return (body.match(/base-card|job-search-card/gi) ?? []).length;
  }
  return 0;
}

export const POST: RequestHandler = async ({ request }) => {
  const body = (await request.json().catch(() => null)) as {
    slug?: string;
    url?: string;
  } | null;

  if (!body || typeof body.slug !== 'string' || typeof body.url !== 'string') {
    throw error(400, 'Передайте slug та url');
  }

  if (!(SOURCE_SLUGS as readonly string[]).includes(body.slug)) {
    throw error(400, 'Непідтримувана платформа');
  }

  const slug = body.slug as SourceSlug;
  let parsed: URL;
  try {
    parsed = new URL(body.url.trim());
  } catch {
    throw error(400, 'Некоректний URL');
  }

  if (parsed.protocol !== 'https:' || !ALLOWED_HOSTS[slug].includes(parsed.hostname.toLowerCase())) {
    throw error(400, 'Домен URL не дозволено для обраної платформи');
  }

  try {
    const res = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; JobFeedPreview/1.0)',
        Accept: 'text/html,application/rss+xml,application/xml;q=0.9,*/*;q=0.8'
      },
      signal: AbortSignal.timeout(8_000)
    });

    const text = res.ok ? await res.text() : '';
    const count = res.ok ? estimateListingsCount(slug, text) : 0;

    return json({
      ok: res.ok,
      status: res.status,
      count
    });
  } catch {
    return json({
      ok: false,
      status: 504,
      count: 0
    });
  }
};
