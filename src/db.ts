import { DatabaseSync } from 'node:sqlite';

// The index is a rebuild artifact: on an older version, tables are dropped and reindexed at startup.
// v3: added grammar_points.
// v4: entries accepts the source type 'minna' (its check constraint changed, so the table is rebuilt).
// v5: entries accepts the source type 'song'.
const SCHEMA_VERSION = 5;

export function openDb(dbPath: string): DatabaseSync {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL');
  createSchema(db);
  return db;
}

/** Run `fn` inside BEGIN/COMMIT; rolls back and rethrows on any error. */
export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function createSchema(db: DatabaseSync): void {
  const version = (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
  if (version < SCHEMA_VERSION) {
    db.exec('DROP TABLE IF EXISTS entries; DROP TABLE IF EXISTS words; DROP TABLE IF EXISTS grammar_points;');
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      term TEXT,
      reading TEXT,
      gloss TEXT,
      raw TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('vocab','grammar','sentence')),
      source_type TEXT NOT NULL CHECK (source_type IN ('lesson','genki','quartet','minna','grammar-note','song')),
      source_ref TEXT NOT NULL,
      section TEXT,
      file TEXT NOT NULL,
      line INTEGER NOT NULL,
      parent_id INTEGER REFERENCES entries(id) ON DELETE CASCADE,
      norm_term TEXT,
      term_f TEXT,
      reading_f TEXT,
      gloss_f TEXT,
      raw_f TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_entries_file ON entries(file);
    CREATE INDEX IF NOT EXISTS idx_entries_norm ON entries(norm_term);
    CREATE INDEX IF NOT EXISTS idx_entries_parent ON entries(parent_id);

    CREATE TABLE IF NOT EXISTS words (
      norm_term TEXT PRIMARY KEY,
      term TEXT NOT NULL,
      reading TEXT,
      gloss TEXT,
      kind TEXT NOT NULL CHECK (kind IN ('vocab','grammar')),
      occurrence_count INTEGER NOT NULL,
      lesson_count INTEGER NOT NULL,
      sources TEXT NOT NULL,
      first_seen TEXT,
      last_seen TEXT,
      reading_sort TEXT,
      chapter_sort TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_words_kind ON words(kind);

    CREATE TABLE IF NOT EXISTS unparsed (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file TEXT NOT NULL,
      line INTEGER NOT NULL,
      text TEXT NOT NULL,
      reason TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS grammar_points (
      slug TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      categories TEXT NOT NULL,
      source TEXT NOT NULL CHECK (source IN ('tofugu','lessons')),
      jlpt_level TEXT,
      title_f TEXT NOT NULL,
      desc_f TEXT NOT NULL
    );
  `);
}
