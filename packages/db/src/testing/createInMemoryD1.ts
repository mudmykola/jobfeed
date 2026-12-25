import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

function toSqliteBindings(values: unknown[]): SQLInputValue[] {
  return values.map((v) => {
    if (v === undefined || v === null) return null;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (v instanceof Date) return v.getTime();
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'bigint') return v;
    if (v instanceof Uint8Array) return v;
    return JSON.stringify(v);
  });
}

function createPreparedStatement(sqlite: DatabaseSync, query: string, bindings: unknown[] = []) {
  const execMeta = () => ({
    duration: 0,
    size_after: 0,
    rows_read: 0,
    rows_written: 0,
    last_row_id: 0,
    changed_db: false,
    changes: 0
  });

  const stmtApi = {
    bind(...params: unknown[]) {
      return createPreparedStatement(sqlite, query, params);
    },
    async all<T = Record<string, unknown>>() {
      const prepared = sqlite.prepare(query);
      const rows = prepared.all(...toSqliteBindings(bindings)) as T[];
      return {
        results: rows,
        success: true as const,
        meta: execMeta()
      };
    },
    async raw<T = unknown[]>(options?: { columnNames?: boolean }) {
      const prepared = sqlite.prepare(query);
      prepared.setReturnArrays(true);
      const tuples = prepared.all(...toSqliteBindings(bindings)) as unknown as T[];
      if (options?.columnNames) {
        const cols = prepared.columns().map((c) => c.name);
        return [cols as unknown as T, ...tuples];
      }
      return tuples;
    },
    async first<T = Record<string, unknown>>(colName?: string) {
      const prepared = sqlite.prepare(query);
      const row = prepared.get(...toSqliteBindings(bindings)) as Record<string, unknown> | undefined;
      if (!row) return null;
      if (colName) return (row[colName] ?? null) as T;
      return row as T;
    },
    async run() {
      const prepared = sqlite.prepare(query);
      const result = prepared.run(...toSqliteBindings(bindings));
      return {
        results: [],
        success: true as const,
        meta: {
          ...execMeta(),
          changes: Number(result.changes ?? 0),
          last_row_id: Number(result.lastInsertRowid ?? 0),
          changed_db: Number(result.changes ?? 0) > 0
        }
      };
    }
  };

  return stmtApi;
}

/**
 * Створює повноцінну in-memory SQLite-базу з інтерфейсом Cloudflare D1Database
 * і проганяє всі реальні SQL-міграції з `packages/db/migrations/*.sql`.
 */
export function createInMemoryD1(): { d1: D1Database; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');

  const migrationsDir = path.resolve(import.meta.dirname, '../../migrations');
  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of migrationFiles) {
    const sqlText = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    sqlite.exec(sqlText);
  }

  const d1 = {
    prepare(query: string) {
      return createPreparedStatement(sqlite, query);
    },
    async batch(statements: Array<{ all: () => Promise<unknown> }>) {
      const out = [];
      for (const s of statements) {
        out.push(await s.all());
      }
      return out;
    },
    async exec(query: string) {
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
    async dump() {
      return new ArrayBuffer(0);
    },
    withSession() {
      return d1;
    }
  } as unknown as D1Database;

  return { d1, sqlite };
}
