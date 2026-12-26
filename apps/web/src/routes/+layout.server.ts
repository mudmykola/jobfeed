import { redirect } from '@sveltejs/kit';
import { LOCALE_COOKIE_NAME, resolveLocale } from '$lib/i18n';
import { THEME_COOKIE_NAME, resolveTheme } from '$lib/stores/theme';
import { getEnv } from '$lib/server/platform/getEnv';
import {
  attachWorkspaceBySyncKey,
  resolveCurrentWorkspace
} from '$lib/server/workspace/resolveWorkspace';
import { normalizeSiteOrigin } from '$lib/utils/seo/buildSeoMeta';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ cookies, platform, url }) => {
  const env = getEnv(platform);

  // Magic Sync Link (?syncKey=JF-XXXX-XXXX-XXXX) — прив’язуємо пристрій і одразу чистимо ключ із URL
  const incomingSyncKey = url.searchParams.get('syncKey')?.trim();
  if (incomingSyncKey) {
    const attached = await attachWorkspaceBySyncKey(
      env.DB,
      cookies,
      incomingSyncKey,
      url.protocol === 'https:'
    );

    const cleanUrl = new URL(url);
    cleanUrl.searchParams.delete('syncKey');
    if (!attached) {
      cleanUrl.searchParams.set('syncError', 'not_found');
    } else {
      cleanUrl.searchParams.delete('syncError');
    }
    throw redirect(303, `${cleanUrl.pathname}${cleanUrl.search}`);
  }

  const { profile, summary } = await resolveCurrentWorkspace(env.DB, cookies);
  const siteOrigin = normalizeSiteOrigin(platform?.env?.WEB_APP_URL || url.origin);
  const locale = resolveLocale(cookies.get(LOCALE_COOKIE_NAME));
  const theme = resolveTheme(cookies.get(THEME_COOKIE_NAME));
  const analyticsEnabled = Boolean(platform?.env?.AMPLITUDE_API_KEY?.trim());
  const clarityProjectId = platform?.env?.CLARITY_PROJECT_ID?.trim() || null;
  const ga4MeasurementId = platform?.env?.GA4_MEASUREMENT_ID?.trim() || null;
  return {
    profile,
    workspace: summary,
    siteOrigin,
    locale,
    theme,
    analyticsEnabled,
    clarityProjectId,
    ga4MeasurementId
  };
};
