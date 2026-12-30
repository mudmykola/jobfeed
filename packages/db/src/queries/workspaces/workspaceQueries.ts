import {
  sanitizeTrackerUiPrefs,
  TRACKER_STATUSES,
  type CandidateProfile,
  type TrackerUiPrefs,
  type WorkspaceSummary
} from '@jobfeed/shared';
import { eq, isNotNull } from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { userJobStates } from '../../schema/userJobStates.ts';
import { workspaces, type WorkspaceRow } from '../../schema/workspaces.ts';

const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TRACKER_SET = new Set<string>(TRACKER_STATUSES);

function randomFromAlphabet(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += KEY_ALPHABET[bytes[i]! % KEY_ALPHABET.length];
  }
  return out;
}

/**
 * Генерує криптостійкий ключ синхронізації формату `JF-XXXX-XXXX-XXXX`
 * (~60 біт ентропії без візуально схожих символів 0/O/1/I).
 */
export function generateSyncKey(): string {
  return `JF-${randomFromAlphabet(4)}-${randomFromAlphabet(4)}-${randomFromAlphabet(4)}`;
}

export async function getSubscribedAlertWorkspaces(
  db: JobFeedDb
): Promise<Array<{ id: string; profile: CandidateProfile }>> {
  const rows = await db
    .select({ id: workspaces.id, profileJson: workspaces.profileJson })
    .from(workspaces)
    .where(isNotNull(workspaces.profileJson))
    .limit(50);

  const out: Array<{ id: string; profile: CandidateProfile }> = [];
  for (const row of rows) {
    const profile = row.profileJson as CandidateProfile | null;
    const webhookUrl = profile?.alertWebhookUrl?.trim();
    if (profile && webhookUrl && webhookUrl.startsWith('https://')) {
      out.push({ id: row.id, profile });
    }
  }
  return out;
}

export async function getWorkspaceUiPrefs(
  db: JobFeedDb,
  workspaceId: string
): Promise<TrackerUiPrefs> {
  const rows = await db
    .select({ uiPrefsJson: workspaces.uiPrefsJson })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .limit(1);
  const raw = rows[0]?.uiPrefsJson;
  if (!raw) return {};
  try {
    return sanitizeTrackerUiPrefs(JSON.parse(raw));
  } catch {
    return {};
  }
}

export async function updateWorkspaceUiPrefs(
  db: JobFeedDb,
  workspaceId: string,
  prefs: TrackerUiPrefs
): Promise<TrackerUiPrefs> {
  const clean = sanitizeTrackerUiPrefs(prefs);
  await db
    .update(workspaces)
    .set({
      uiPrefsJson: JSON.stringify(clean),
      updatedAt: new Date()
    })
    .where(eq(workspaces.id, workspaceId));
  return clean;
}

export function generateWorkspaceId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `ws_${hex}`;
}

/**
 * Нормалізує введений користувачем ключ синхронізації (дозволяє пробіли,
 * нижній регістр або введення без дефісів) і валідує формат `JF-XXXX-XXXX-XXXX`.
 */
export function normalizeSyncKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!compact.startsWith('JF') || compact.length !== 14) return null;
  const body = compact.slice(2);
  if (!/^[A-Z0-9]{12}$/.test(body)) return null;
  return `JF-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}`;
}

export interface WorkspaceRecord {
  id: string;
  syncKey: string;
  profile: CandidateProfile | null;
  createdAt: Date;
  updatedAt: Date;
}

function hydrateWorkspaceRow(row: WorkspaceRow): WorkspaceRecord {
  let profile: CandidateProfile | null = null;
  if (row.profileJson) {
    try {
      const parsed = JSON.parse(row.profileJson) as CandidateProfile;
      if (parsed && typeof parsed === 'object') {
        profile = parsed;
      }
    } catch {
      profile = null;
    }
  }
  return {
    id: row.id,
    syncKey: row.syncKey,
    profile,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export async function getWorkspaceById(
  db: JobFeedDb,
  workspaceId: string
): Promise<WorkspaceRecord | null> {
  if (!workspaceId.trim()) return null;
  const rows = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId.trim()))
    .limit(1);
  const row = rows[0];
  return row ? hydrateWorkspaceRow(row) : null;
}

export async function getWorkspaceBySyncKey(
  db: JobFeedDb,
  rawSyncKey: string
): Promise<WorkspaceRecord | null> {
  const normalized = normalizeSyncKey(rawSyncKey);
  if (!normalized) return null;
  const rows = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.syncKey, normalized))
    .limit(1);
  const row = rows[0];
  return row ? hydrateWorkspaceRow(row) : null;
}

export async function createWorkspace(
  db: JobFeedDb,
  initialProfile: CandidateProfile | null = null
): Promise<WorkspaceRecord> {
  const now = new Date();
  const id = generateWorkspaceId();
  const syncKey = generateSyncKey();
  const profileJson = initialProfile ? JSON.stringify(initialProfile) : null;

  const inserted = await db
    .insert(workspaces)
    .values({
      id,
      syncKey,
      profileJson,
      createdAt: now,
      updatedAt: now
    })
    .returning();

  return hydrateWorkspaceRow(inserted[0]!);
}

export async function updateWorkspaceProfile(
  db: JobFeedDb,
  workspaceId: string,
  profile: CandidateProfile | null
): Promise<WorkspaceRecord | null> {
  const now = new Date();
  const updated = await db
    .update(workspaces)
    .set({
      profileJson: profile ? JSON.stringify(profile) : null,
      updatedAt: now
    })
    .where(eq(workspaces.id, workspaceId))
    .returning();

  const row = updated[0];
  return row ? hydrateWorkspaceRow(row) : null;
}

export async function getWorkspaceSummary(
  db: JobFeedDb,
  workspace: WorkspaceRecord
): Promise<WorkspaceSummary> {
  const stateRows = await db
    .select({
      status: userJobStates.status,
      notes: userJobStates.notes
    })
    .from(userJobStates)
    .where(eq(userJobStates.workspaceId, workspace.id));

  let trackerCount = 0;
  let skippedCount = 0;
  let notesCount = 0;

  for (const row of stateRows) {
    if (TRACKER_SET.has(row.status)) trackerCount += 1;
    if (row.status === 'hidden') skippedCount += 1;
    if (row.notes && row.notes.trim().length > 0) notesCount += 1;
  }

  return {
    id: workspace.id,
    syncKey: workspace.syncKey,
    trackerCount,
    skippedCount,
    notesCount,
    updatedAtMs: workspace.updatedAt.getTime()
  };
}
