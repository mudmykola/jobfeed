import { createDb, getWorkspaceSummary } from '@jobfeed/db';
import { error, json } from '@sveltejs/kit';
import { getEnv } from '$lib/server/platform/getEnv';
import {
  attachWorkspaceBySyncKey,
  clearWorkspaceCookie,
  ensureWorkspace,
  syncProfileCookie
} from '$lib/server/workspace/resolveWorkspace';
import type { RequestHandler } from './$types';

/**
 * POST /api/workspace — гарантує створення хмарного простору в D1
 * та повертає його ключ синхронізації.
 */
export const POST: RequestHandler = async ({ cookies, platform, url }) => {
  const env = getEnv(platform);
  const workspace = await ensureWorkspace(env.DB, cookies, url.protocol === 'https:');
  const summary = await getWorkspaceSummary(createDb(env.DB), workspace);
  return json({ ok: true, workspace: summary });
};

/**
 * PUT /api/workspace — підключає пристрій до існуючого простору за ключем `JF-XXXX-XXXX-XXXX`.
 */
export const PUT: RequestHandler = async ({ request, cookies, platform, url }) => {
  const env = getEnv(platform);
  const body = (await request.json().catch(() => null)) as { syncKey?: string } | null;
  const rawKey = body?.syncKey?.trim() ?? '';

  if (!rawKey) {
    throw error(400, 'Введіть ключ простору формату JF-XXXX-XXXX-XXXX');
  }

  const attached = await attachWorkspaceBySyncKey(
    env.DB,
    cookies,
    rawKey,
    url.protocol === 'https:'
  );

  if (!attached) {
    throw error(404, 'Простір із таким ключем не знайдено. Перевірте формат JF-XXXX-XXXX-XXXX');
  }

  return json({
    ok: true,
    workspace: attached.summary,
    profile: attached.profile
  });
};

/**
 * DELETE /api/workspace — від’єднує поточний браузер від простору
 * (дані залишаються в D1 і доступні за ключем).
 */
export const DELETE: RequestHandler = async ({ cookies, url }) => {
  clearWorkspaceCookie(cookies);
  syncProfileCookie(cookies, null, url.protocol === 'https:');
  return json({ ok: true });
};
