import { clearSourceCooldown, createDb } from '@jobfeed/db';
import {
  ALLOWED_SYNC_INTERVALS,
  getDefaultSyncInterval,
  SOURCE_SLUGS,
  type ParserType,
  type SourceSlug
} from '@jobfeed/shared';
import { fail } from '@sveltejs/kit';
import { getEnv } from '$lib/server/platform/getEnv';
import {
  clearOldScrapeRuns,
  loadSourcesOverview,
  saveSourceConfig,
  setSourceActive,
  setSourceInterval
} from '$lib/server/services/jobsService';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ platform, url }) => {
  const env = getEnv(platform);
  const overview = await loadSourcesOverview(env.DB);
  const rawTab = url.searchParams.get('tab');
  const initialTab = rawTab === 'runs' ? 'runs' : 'sources';
  return { ...overview, initialTab };
};

const ALLOWED_SOURCE_HOSTS: Record<SourceSlug, readonly string[]> = {
  djinni: ['djinni.co', 'www.djinni.co'],
  dou: ['jobs.dou.ua', 'dou.ua'],
  happymonday: ['happymonday.jobs', 'www.happymonday.jobs', 'happymonday.ua', 'www.happymonday.ua'],
  linkedin: ['www.linkedin.com', 'linkedin.com'],
  manual: ['t.me']
};

function sanitizeSourceUrls(slug: SourceSlug, rawBaseUrl: string): string | null {
  const allowedHosts = ALLOWED_SOURCE_HOSTS[slug];
  const validUrls: string[] = [];

  for (const line of rawBaseUrl.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') return null;
      if (!allowedHosts.includes(parsed.hostname.toLowerCase())) return null;
      validUrls.push(parsed.toString());
    } catch {
      return null;
    }
  }

  return validUrls.length > 0 ? validUrls.join('\n') : null;
}

export const actions: Actions = {
  toggle: async ({ request, platform }) => {
    const env = getEnv(platform);
    const formData = await request.formData();
    const id = Number(formData.get('id'));
    const isActive = formData.get('isActive') === '1';

    if (!Number.isInteger(id) || id <= 0) {
      return fail(400, { error: 'Некоректний ID джерела' });
    }

    await setSourceActive(env.DB, id, isActive);
    return { ok: true };
  },

  interval: async ({ request, platform }) => {
    const env = getEnv(platform);
    const formData = await request.formData();
    const id = Number(formData.get('id'));
    const minutes = Number(formData.get('syncIntervalMinutes'));

    if (!Number.isInteger(id) || id <= 0) {
      return fail(400, { error: 'Некоректний ID джерела' });
    }
    if (!ALLOWED_SYNC_INTERVALS.has(minutes)) {
      return fail(400, { error: 'Непідтримуваний інтервал синхронізації' });
    }

    await setSourceInterval(env.DB, id, minutes);
    return { ok: true };
  },

  pruneRuns: async ({ platform }) => {
    const env = getEnv(platform);
    const deleted = await clearOldScrapeRuns(env.DB, 7);
    return { ok: true, deleted };
  },

  resetCooldown: async ({ request, platform }) => {
    const env = getEnv(platform);
    const formData = await request.formData();
    const slug = String(formData.get('slug') ?? '');
    if (!(SOURCE_SLUGS as readonly string[]).includes(slug)) {
      return fail(400, { error: 'Некоректне джерело' });
    }
    await clearSourceCooldown(createDb(env.DB), slug as SourceSlug);
    return { ok: true };
  },

  save: async ({ request, platform }) => {
    const env = getEnv(platform);
    const formData = await request.formData();

    const slugRaw = String(formData.get('slug') ?? '').trim();
    const name = String(formData.get('name') ?? '').trim();
    const baseUrl = String(formData.get('baseUrl') ?? '').trim();
    const parserRaw = String(formData.get('parserType') ?? 'html').trim();
    const intervalRaw = Number(formData.get('syncIntervalMinutes'));

    if (!(SOURCE_SLUGS as readonly string[]).includes(slugRaw)) {
      return fail(400, { error: 'Непідтримувана платформа джерела' });
    }
    if (!name || !baseUrl) {
      return fail(400, { error: 'Заповніть назву та URL пошуку' });
    }

    const slug = slugRaw as SourceSlug;
    const sanitizedBaseUrl = sanitizeSourceUrls(slug, baseUrl);
    if (!sanitizedBaseUrl) {
      return fail(400, {
        error: `Дозволені лише HTTPS-посилання домену ${ALLOWED_SOURCE_HOSTS[slug][0]}`
      });
    }

    const parserType: ParserType = parserRaw === 'browser' ? 'browser' : 'html';
    const syncIntervalMinutes = ALLOWED_SYNC_INTERVALS.has(intervalRaw)
      ? intervalRaw
      : getDefaultSyncInterval(slug);

    await saveSourceConfig(env.DB, {
      slug,
      name,
      baseUrl: sanitizedBaseUrl,
      parserType,
      syncIntervalMinutes
    });

    return { ok: true };
  }
};
