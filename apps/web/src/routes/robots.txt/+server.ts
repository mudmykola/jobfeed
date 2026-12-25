import { normalizeSiteOrigin } from '$lib/utils/seo/buildSeoMeta';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ platform, url }) => {
  const origin = normalizeSiteOrigin(platform?.env?.WEB_APP_URL || url.origin);

  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /tracker',
    'Disallow: /sources',
    'Disallow: /*?syncKey=',
    'Disallow: /*&syncKey=',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    ''
  ].join('\n');

  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600'
    }
  });
};
