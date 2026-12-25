import {
  createDb,
  createWorkspace,
  getWorkspaceById,
  getWorkspaceBySyncKey,
  getWorkspaceSummary,
  updateWorkspaceProfile,
  type WorkspaceRecord
} from '@jobfeed/db';
import {
  PROFILE_COOKIE_NAME,
  WORKSPACE_COOKIE_NAME,
  type CandidateProfile,
  type WorkspaceSummary
} from '@jobfeed/shared';
import type { Cookies } from '@sveltejs/kit';
import {
  parseProfileCookie,
  sanitizeCandidateProfile
} from '$lib/server/profile/parseProfileCookie';

const ONE_YEAR_SEC = 60 * 60 * 24 * 365;

export function setWorkspaceCookie(cookies: Cookies, workspaceId: string, isHttps: boolean): void {
  cookies.set(WORKSPACE_COOKIE_NAME, workspaceId, {
    path: '/',
    maxAge: ONE_YEAR_SEC,
    sameSite: 'lax',
    secure: isHttps,
    httpOnly: true
  });
}

export function clearWorkspaceCookie(cookies: Cookies): void {
  cookies.delete(WORKSPACE_COOKIE_NAME, { path: '/' });
}

export function syncProfileCookie(
  cookies: Cookies,
  profile: CandidateProfile | null,
  isHttps: boolean
): void {
  if (!profile) {
    cookies.delete(PROFILE_COOKIE_NAME, { path: '/' });
    return;
  }
  cookies.set(PROFILE_COOKIE_NAME, JSON.stringify(profile), {
    path: '/',
    maxAge: ONE_YEAR_SEC,
    sameSite: 'lax',
    secure: isHttps,
    httpOnly: false
  });
}

export interface ResolvedWorkspaceContext {
  workspace: WorkspaceRecord | null;
  summary: WorkspaceSummary | null;
  profile: CandidateProfile | null;
}

/**
 * Читає поточний простір без запису в D1 (захист від спаму порожніми рядками від ботів на GET).
 */
export async function resolveCurrentWorkspace(
  d1: D1Database,
  cookies: Cookies
): Promise<ResolvedWorkspaceContext> {
  const cookieProfile = parseProfileCookie(cookies);
  const wsId = cookies.get(WORKSPACE_COOKIE_NAME)?.trim();

  if (!wsId) {
    return {
      workspace: null,
      summary: null,
      profile: cookieProfile
    };
  }

  const db = createDb(d1);
  const workspace = await getWorkspaceById(db, wsId);
  if (!workspace) {
    return {
      workspace: null,
      summary: null,
      profile: cookieProfile
    };
  }

  const sanitizedWsProfile = workspace.profile
    ? sanitizeCandidateProfile(workspace.profile)
    : null;
  const summary = await getWorkspaceSummary(db, workspace);

  return {
    workspace,
    summary,
    profile: sanitizedWsProfile ?? cookieProfile
  };
}

/**
 * Повертає існуючий простір або ліниво створює новий у D1 при першій персональній дії
 * (скіп, збереження, відгук, збереження профілю або створення ключа синхронізації).
 */
export async function ensureWorkspace(
  d1: D1Database,
  cookies: Cookies,
  isHttps: boolean
): Promise<WorkspaceRecord> {
  const db = createDb(d1);
  const wsId = cookies.get(WORKSPACE_COOKIE_NAME)?.trim();

  if (wsId) {
    const existing = await getWorkspaceById(db, wsId);
    if (existing) return existing;
  }

  const seedProfile = parseProfileCookie(cookies);
  const created = await createWorkspace(db, seedProfile);
  setWorkspaceCookie(cookies, created.id, isHttps);
  return created;
}

/**
 * Підключає поточний пристрій до існуючого простору за ключем `JF-XXXX-XXXX-XXXX`.
 */
export async function attachWorkspaceBySyncKey(
  d1: D1Database,
  cookies: Cookies,
  rawSyncKey: string,
  isHttps: boolean
): Promise<{
  workspace: WorkspaceRecord;
  summary: WorkspaceSummary;
  profile: CandidateProfile | null;
} | null> {
  const db = createDb(d1);
  const workspace = await getWorkspaceBySyncKey(db, rawSyncKey);
  if (!workspace) return null;

  const sanitizedProfile = workspace.profile
    ? sanitizeCandidateProfile(workspace.profile)
    : null;

  setWorkspaceCookie(cookies, workspace.id, isHttps);
  syncProfileCookie(cookies, sanitizedProfile, isHttps);

  const summary = await getWorkspaceSummary(db, workspace);
  return { workspace, summary, profile: sanitizedProfile };
}

export async function saveProfileToWorkspace(
  d1: D1Database,
  cookies: Cookies,
  profile: CandidateProfile | null,
  isHttps: boolean
): Promise<{ workspace: WorkspaceRecord | null; summary: WorkspaceSummary | null }> {
  const db = createDb(d1);
  const wsId = cookies.get(WORKSPACE_COOKIE_NAME)?.trim();

  if (!profile) {
    syncProfileCookie(cookies, null, isHttps);
    if (!wsId) return { workspace: null, summary: null };
    const updated = await updateWorkspaceProfile(db, wsId, null);
    const summary = updated ? await getWorkspaceSummary(db, updated) : null;
    return { workspace: updated, summary };
  }

  const workspace = await ensureWorkspace(d1, cookies, isHttps);
  const updated = (await updateWorkspaceProfile(db, workspace.id, profile)) ?? workspace;
  syncProfileCookie(cookies, profile, isHttps);
  const summary = await getWorkspaceSummary(db, updated);
  return { workspace: updated, summary };
}
