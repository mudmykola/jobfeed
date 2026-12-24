import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '../../..');
export const DEFAULT_LOCAL_D1_PATH = path.join(REPO_ROOT, '.wrangler', 'state', 'local-d1.sqlite');

function normalizeParam(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value instanceof Date) return value.getTime();
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'bigint' ||
    value instanceof Uint8Array
  ) {
    return value;
  }
  return String(value);
}

/**
 * Створює локальний D1Database-сумісний об'єкт поверх Node.js `node:sqlite`.
 */
export function openLocalD1(dbPath = DEFAULT_LOCAL_D1_PATH) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA foreign_keys = ON;');

  const createStatement = (sqlText, boundParams = []) => ({
    bind(...values) {
      return createStatement(sqlText, values.map(normalizeParam));
    },
    async first(colName) {
      const stmt = sqlite.prepare(sqlText);
      const row = stmt.get(...boundParams);
      if (!row) return null;
      if (colName) return row[colName] ?? null;
      return row;
    },
    async run() {
      const stmt = sqlite.prepare(sqlText);
      const info = stmt.run(...boundParams);
      return {
        results: [],
        success: true,
        meta: {
          duration: 1,
          size_after: 0,
          rows_read: 0,
          rows_written: Number(info.changes ?? 0),
          last_row_id: Number(info.lastInsertRowid ?? 0),
          changed_db: Number(info.changes ?? 0) > 0,
          changes: Number(info.changes ?? 0)
        }
      };
    },
    async all() {
      const stmt = sqlite.prepare(sqlText);
      const rows = stmt.all(...boundParams);
      return {
        results: rows,
        success: true,
        meta: {
          duration: 1,
          size_after: 0,
          rows_read: rows.length,
          rows_written: 0,
          last_row_id: 0,
          changed_db: false,
          changes: 0
        }
      };
    },
    async raw(options) {
      const stmt = sqlite.prepare(sqlText);
      if (typeof stmt.setReturnArrays === 'function') {
        stmt.setReturnArrays(true);
        return stmt.all(...boundParams);
      }
      const rows = stmt.all(...boundParams);
      const mapped = rows.map((row) => Object.values(row));
      if (options?.columnNames && rows[0]) {
        return [Object.keys(rows[0]), ...mapped];
      }
      return mapped;
    }
  });

  const d1 = {
    prepare(query) {
      return createStatement(query);
    },
    async batch(statements) {
      const results = [];
      for (const stmt of statements) {
        results.push(await stmt.all());
      }
      return results;
    },
    async exec(query) {
      sqlite.exec(query);
      return { count: 1, duration: 1 };
    },
    async dump() {
      return new ArrayBuffer(0);
    },
    withSession() {
      return d1;
    }
  };

  return {
    d1,
    sqlite,
    close() {
      sqlite.close();
    }
  };
}
