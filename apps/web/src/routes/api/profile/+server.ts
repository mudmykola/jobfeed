import { json } from '@sveltejs/kit';
import { getEnv } from '$lib/server/platform/getEnv';
import { sanitizeCandidateProfile } from '$lib/server/profile/parseProfileCookie';
import { saveProfileToWorkspace } from '$lib/server/workspace/resolveWorkspace';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies, platform, url }) => {
  const env = getEnv(platform);
  const body = (await request.json().catch(() => null)) as unknown;
  const sanitized = sanitizeCandidateProfile(body);

  const { summary } = await saveProfileToWorkspace(
    env.DB,
    cookies,
    sanitized,
    url.protocol === 'https:'
  );

  return json({ ok: true, profile: sanitized, workspace: summary });
};

export const DELETE: RequestHandler = async ({ cookies, platform, url }) => {
  const env = getEnv(platform);
  const { summary } = await saveProfileToWorkspace(
    env.DB,
    cookies,
    null,
    url.protocol === 'https:'
  );
  return json({ ok: true, profile: null, workspace: summary });
};
