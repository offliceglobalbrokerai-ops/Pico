import { DatabaseSync } from 'node:sqlite';

/**
 * WORLD CORE X — Foundation 1.0 database connection.
 * Single shared SQLite connection for ALL modules (Foundation + Discovery).
 * Never instantiate a second DatabaseSync elsewhere.
 */

const DATABASE_PATH = process.env.WCX_DB_PATH ?? './data/worldcorex.db';

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!db) {
    db = new DatabaseSync(DATABASE_PATH);
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(`
      CREATE TABLE IF NOT EXISTS wcx_migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        module TEXT NOT NULL,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(module, name)
      );
    `);
  }
  return db;
}

/** Idempotent migration runner — each module registers its own migrations. */
export function applyMigrations(
  module: string,
  migrations: Array<{ name: string; sql: string }>,
): void {
  const database = getDb();
  const stmt = database.prepare(
    'INSERT OR IGNORE INTO wcx_migrations (module, name) VALUES (?, ?)',
  );
  for (const migration of migrations) {
    const already = database
      .prepare('SELECT 1 FROM wcx_migrations WHERE module = ? AND name = ?')
      .get(module, migration.name);
    if (already) continue;
    database.exec(migration.sql);
    stmt.run(module, migration.name);
  }
}

/** Small helper: run a parameterized query returning rows. */
export function query<T = Record<string, unknown>>(
  sql: string,
  params: Array<string | number | null> = [],
): T[] {
  return getDb().prepare(sql).all(...params) as unknown as T[];
}

/** Small helper: run a parameterized statement returning the first row. */
export function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: Array<string | number | null> = [],
): T | undefined {
  return getDb().prepare(sql).get(...params) as T | undefined;
}

/** Small helper: run a mutation (INSERT/UPDATE/DELETE). */
export function run(sql: string, params: Array<string | number | null> = []): void {
  getDb().prepare(sql).run(...params);
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
}
