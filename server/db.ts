import Database from "better-sqlite3";
import { dirname, join } from "node:path";
import { mkdirSync } from "node:fs";

export type IssueRecord = {
  id: string;
  title: string;
  description: string;
  score: number;
  triaged_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AppDatabase = Database.Database;

export function createDatabase(filename = process.env.DATABASE_PATH ?? "data/issues.db") {
  if (filename !== ":memory:") {
    mkdirSync(dirname(filename), { recursive: true });
  }

  const db = new Database(filename);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  initDatabase(db);

  return db;
}

export function createTestDatabase() {
  return createDatabase(":memory:");
}

export function initDatabase(db: AppDatabase) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS issues (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      score INTEGER NOT NULL DEFAULT 0,
      triaged_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  migrateDatabase(db);
}

export function listIssues(db: AppDatabase) {
  return db
    .prepare(
      `
      SELECT id, title, description, score, triaged_at, created_at, updated_at
      FROM issues
      ORDER BY score DESC, created_at ASC, id ASC
      `
    )
    .all() as IssueRecord[];
}

export function findIssue(db: AppDatabase, id: string) {
  return db
    .prepare(
      `
      SELECT id, title, description, score, triaged_at, created_at, updated_at
      FROM issues
      WHERE id = ?
      `
    )
    .get(id) as IssueRecord | undefined;
}

export function defaultDatabasePath() {
  return join(process.cwd(), "data", "issues.db");
}

function migrateDatabase(db: AppDatabase) {
  const columns = db.prepare("PRAGMA table_info(issues)").all() as Array<{ name: string }>;
  const hasTriagedAt = columns.some((column) => column.name === "triaged_at");

  if (!hasTriagedAt) {
    db.exec("ALTER TABLE issues ADD COLUMN triaged_at TEXT;");
  }

  db.prepare(
    `
    UPDATE issues
    SET triaged_at = updated_at
    WHERE triaged_at IS NULL
      AND (score > 0 OR updated_at <> created_at)
    `
  ).run();
}
