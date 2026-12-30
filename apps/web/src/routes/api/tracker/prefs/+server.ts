import { createDb, getWorkspaceUiPrefs, updateWorkspaceUiPrefs } from '@jobfeed/db';
import { sanitizeTrackerUiPrefs } from '@jobfeed/shared';
import { json } from '@sveltejs/kit';
import { getEnv } from '$lib/server/platform/getEnv';
import { resolveCurrentWorkspace } from '$lib/server/workspace/resolveWorkspace';
import type { RequestHandler } from './$types';

const TRACKER_PREFS_COOKIE = 'jobfeed_tracker_prefs';

export const PATCH: RequestHandler = async ({ request, platform, cookies, url }) => {
  const env = getEnv(platform);
  const body = (await request.json().catch(() => null)) as unknown;
  const patch = sanitizeTrackerUiPrefs(body);

  let existingCookie: Record<string, unknown> = {};
  const rawCookie = cookies.get(TRACKER_PREFS_COOKIE);
  if (rawCookie) {
    try {
      existingCookie = JSON.parse(rawCookie) as Record<string, unknown>;
    } catch {
      existingCookie = {};
    }
  }

  let merged = sanitizeTrackerUiPrefs({ ...existingCookie, ...patch });

  // Якщо користувач має активний воркспейс — зберігаємо налаштування і в D1 для крос-девайс синхронізації
  const resolved = await resolveCurrentWorkspace(env.DB, cookies);
  if (resolved.workspace) {
    const db = createDb(env.DB);
    const dbPrefs = await getWorkspaceUiPrefs(db, resolved.workspace.id);
    merged = await updateWorkspaceUiPrefs(db, resolved.workspace.id, { ...dbPrefs, ...merged });
  }

  cookies.set(TRACKER_PREFS_COOKIE, JSON.stringify(merged), {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    httpOnly: false,
    sameSite: 'lax',
    secure: url.protocol === 'https:'
  });

  return json({ ok: true, prefs: merged });
};
