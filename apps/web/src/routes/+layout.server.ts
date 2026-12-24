import { parseProfileCookie } from '$lib/server/profile/parseProfileCookie';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ cookies }) => {
  const profile = parseProfileCookie(cookies);
  return { profile };
};
