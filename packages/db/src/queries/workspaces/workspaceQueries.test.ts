import { describe, expect, it } from 'vitest';
import {
  generateSyncKey,
  generateWorkspaceId,
  normalizeSyncKey
} from './workspaceQueries.ts';

describe('workspaceQueries helpers', () => {
  it('generates valid JF-XXXX-XXXX-XXXX sync keys and opaque workspace IDs', () => {
    const k1 = generateSyncKey();
    const k2 = generateSyncKey();
    expect(k1).toMatch(/^JF-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(k1).not.toBe(k2);

    const id1 = generateWorkspaceId();
    const id2 = generateWorkspaceId();
    expect(id1).toMatch(/^ws_[a-f0-9]{32}$/);
    expect(id1).not.toBe(id2);
  });

  it('normalizes lowercase, spaces, or dashless sync keys and rejects invalid ones', () => {
    expect(normalizeSyncKey('jf-ab12-cd34-ef56')).toBe('JF-AB12-CD34-EF56');
    expect(normalizeSyncKey('  jf ab12 cd34 ef56  ')).toBe('JF-AB12-CD34-EF56');
    expect(normalizeSyncKey('JFAB12CD34EF56')).toBe('JF-AB12-CD34-EF56');
    expect(normalizeSyncKey('INVALID')).toBeNull();
    expect(normalizeSyncKey('JF-123')).toBeNull();
    expect(normalizeSyncKey('')).toBeNull();
    expect(normalizeSyncKey(null)).toBeNull();
  });
});
