import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPackageDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(dbPackageDir, '../..');
const stateDir = path.join(repoRoot, '.wrangler', 'state');
const dbFilePath = path.join(stateDir, 'local-d1.sqlite');
const migrationsDir = path.join(dbPackageDir, 'migrations');
const seedFilePath = path.join(dbPackageDir, 'seed.sql');

fs.mkdirSync(stateDir, { recursive: true });
const db = new DatabaseSync(dbFilePath);
db.exec('PRAGMA foreign_keys = ON;');

const mode = process.argv.includes('--seed') ? 'seed' : 'migrate';

if (mode === 'migrate') {
  db.exec(`
    CREATE TABLE IF NOT EXISTS d1_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const appliedRows = db.prepare('SELECT name FROM d1_migrations').all();
  const applied = new Set(appliedRows.map((row) => String(row.name)));

  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const isBenignIdempotentDdlError = (err) => {
    const msg = err instanceof Error ? err.message : String(err);
    return /duplicate column name:|already exists/i.test(msg);
  };

  const splitSqlStatements = (sqlContent) => {
    const withoutLineComments = sqlContent
      .split(/\r?\n/)
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n');

    return withoutLineComments
      .split(/-->\s*statement-breakpoint|;/i)
      .map((chunk) => chunk.trim())
      .filter(Boolean);
  };

  let newlyApplied = 0;

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`• Skipping already applied migration: ${file}`);
      continue;
    }

    const sqlContent = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const statements = splitSqlStatements(sqlContent);

    db.exec('BEGIN');
    try {
      let skippedDdl = 0;
      for (const stmt of statements) {
        try {
          db.exec(stmt);
        } catch (stmtErr) {
          if (isBenignIdempotentDdlError(stmtErr)) {
            skippedDdl += 1;
            continue;
          }
          throw stmtErr;
        }
      }
      db.prepare('INSERT OR IGNORE INTO d1_migrations (name) VALUES (?)').run(file);
      db.exec('COMMIT');
      newlyApplied += 1;
      console.log(
        skippedDdl > 0
          ? `✓ Applied migration: ${file} (${skippedDdl} existing DDL skipped)`
          : `✓ Applied migration: ${file}`
      );
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  console.log(
    `Local SQLite D1 ready at ${path.relative(repoRoot, dbFilePath)} (${newlyApplied} new migration(s) applied).`
  );
} else {
  const seedSql = fs.readFileSync(seedFilePath, 'utf8');
  db.exec(seedSql);
  const sourcesCount = db.prepare('SELECT COUNT(*) AS count FROM sources').get();
  const jobsCount = db.prepare('SELECT COUNT(*) AS count FROM jobs').get();
  const runsCount = db.prepare('SELECT COUNT(*) AS count FROM scrape_runs').get();
  console.log(
    `✓ Seeded ${path.relative(repoRoot, dbFilePath)}: ${sourcesCount?.count ?? 0} sources, ${jobsCount?.count ?? 0} jobs, ${runsCount?.count ?? 0} scrape_runs.`
  );
}

db.close();
