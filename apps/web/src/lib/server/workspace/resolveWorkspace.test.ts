import { PROFILE_COOKIE_NAME, WORKSPACE_COOKIE_NAME, type CandidateProfile } from '@jobfeed/shared';
import type { Cookies } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { createInMemoryD1 } from '../../../../../../packages/db/src/testing/createInMemoryD1.ts';
import {
  attachWorkspaceBySyncKey,
  ensureWorkspace,
  resolveCurrentWorkspace,
  saveProfileToWorkspace
} from './resolveWorkspace.ts';

function createMemoryCookies(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  const setCalls: Array<{ name: string; value: string; opts: unknown }> = [];

  const cookies = {
    get: (name: string) => store.get(name),
    set: (name: string, value: string, opts: unknown) => {
      store.set(name, value);
      setCalls.push({ name, value, opts });
    },
    delete: (name: string) => {
      store.delete(name);
    }
  } as unknown as Cookies;

  return { cookies, store, setCalls };
}

describe('resolveWorkspace (anonymous cloud workspace + sync key)', () => {
  it('does NOT write to D1 on read-only guest visits (bot protection)', async () => {
    const { d1, sqlite } = createInMemoryD1();
    const { cookies } = createMemoryCookies();

    const resolved = await resolveCurrentWorkspace(d1, cookies);
    expect(resolved.workspace).toBeNull();
    expect(resolved.summary).toBeNull();

    const rowCount = (sqlite.prepare('SELECT count(*) as c FROM workspaces').get() as { c: number }).c;
    expect(rowCount).toBe(0);

    sqlite.close();
  });

  it('lazily creates workspace seeding legacy cookie profile, and restores it on another device via sync key', async () => {
    const { d1, sqlite } = createInMemoryD1();
    const legacyProfile: CandidateProfile = {
      name: 'My Vue Profile',
      coreSkills: ['Vue', 'Shopify'],
      secondarySkills: ['TypeScript'],
      experienceYears: 4,
      preferredFormat: 'remote',
      englishLevel: 'b1',
      shields: {
        gamblingScam: 'hide',
        excludeLead: 'warn',
        excludeJunior: 'off',
        languageMismatch: 'warn'
      },
      stopWords: ['Java']
    };

    // Device 1 has legacy profile cookie, no workspace yet
    const device1 = createMemoryCookies({
      [PROFILE_COOKIE_NAME]: JSON.stringify(legacyProfile)
    });

    const created = await ensureWorkspace(d1, device1.cookies, true);
    expect(created.id).toMatch(/^ws_/);
    expect(created.syncKey).toMatch(/^JF-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(device1.store.get(WORKSPACE_COOKIE_NAME)).toBe(created.id);

    const wsSetCall = device1.setCalls.find((c) => c.name === WORKSPACE_COOKIE_NAME);
    expect((wsSetCall?.opts as { httpOnly?: boolean; secure?: boolean })?.httpOnly).toBe(true);
    expect((wsSetCall?.opts as { httpOnly?: boolean; secure?: boolean })?.secure).toBe(true);

    // Device 2 (fresh browser) attaches via lowercase/dashless sync key
    const device2 = createMemoryCookies();
    const dashlessKey = created.syncKey.replaceAll('-', '').toLowerCase();
    const attached = await attachWorkspaceBySyncKey(d1, device2.cookies, dashlessKey, true);

    expect(attached).not.toBeNull();
    expect(attached?.workspace.id).toBe(created.id);
    expect(attached?.profile?.name).toBe('My Vue Profile');
    expect(attached?.profile?.shields?.gamblingScam).toBe('hide');
    expect(device2.store.get(WORKSPACE_COOKIE_NAME)).toBe(created.id);

    // Unknown sync key returns null without setting cookies
    const device3 = createMemoryCookies();
    expect(await attachWorkspaceBySyncKey(d1, device3.cookies, 'JF-ZZZZ-ZZZZ-ZZZZ', true)).toBeNull();
    expect(device3.store.get(WORKSPACE_COOKIE_NAME)).toBeUndefined();

    // Updating profile via saveProfileToWorkspace persists to D1 and is visible on Device 1
    const updatedProfile: CandidateProfile = { ...legacyProfile, name: 'Updated Cloud Profile' };
    await saveProfileToWorkspace(d1, device2.cookies, updatedProfile, true);

    const refreshedOnDevice1 = await resolveCurrentWorkspace(d1, device1.cookies);
    expect(refreshedOnDevice1.profile?.name).toBe('Updated Cloud Profile');

    sqlite.close();
  });
});
