import { PROFILE_COOKIE_NAME } from '@jobfeed/shared';
import { json } from '@sveltejs/kit';
import { sanitizeCandidateProfile } from '$lib/server/profile/parseProfileCookie';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies, url }) => {
  const body = (await request.json().catch(() => null)) as unknown;
  const sanitized = sanitizeCandidateProfile(body);

  if (!sanitized) {
    cookies.delete(PROFILE_COOKIE_NAME, { path: '/' });
    return json({ ok: true, profile: null });
  }

  cookies.set(PROFILE_COOKIE_NAME, JSON.stringify(sanitized), {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    secure: url.protocol === 'https:',
    httpOnly: false
  });

  return json({ ok: true, profile: sanitized });
};

export const DELETE: RequestHandler = async ({ cookies }) => {
  cookies.delete(PROFILE_COOKIE_NAME, { path: '/' });
  return json({ ok: true, profile: null });
};
