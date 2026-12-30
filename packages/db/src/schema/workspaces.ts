import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const workspaces = sqliteTable(
  'workspaces',
  {
    id: text('id').primaryKey(),
    syncKey: text('sync_key').notNull(),
    profileJson: text('profile_json'),
    uiPrefsJson: text('ui_prefs_json'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [
    uniqueIndex('workspaces_sync_key_unique').on(table.syncKey),
    index('workspaces_updated_at_idx').on(table.updatedAt)
  ]
);

export type WorkspaceRow = typeof workspaces.$inferSelect;
export type NewWorkspaceRow = typeof workspaces.$inferInsert;
