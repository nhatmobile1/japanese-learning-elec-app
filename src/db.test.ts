import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { openDb } from './db.js';

/** The entries table as schema version 3 created it: its check does not know 'minna'. */
const V3_ENTRIES = `
    CREATE TABLE entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      term TEXT,
      reading TEXT,
      gloss TEXT,
      raw TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('vocab','grammar','sentence')),
      source_type TEXT NOT NULL CHECK (source_type IN ('lesson','genki','quartet','grammar-note')),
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
`;

/** The same table as schema version 4 created it: it knows 'minna' but not 'song'. */
const V4_ENTRIES = V3_ENTRIES.replace("'quartet',", "'quartet','minna',");

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-db-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const version = (db: DatabaseSync) => (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
const insert = (db: DatabaseSync, raw: string, type: string, ref: string) =>
  db
    .prepare(`INSERT INTO entries (raw, kind, source_type, source_ref, file, line, raw_f)
              VALUES (?, 'vocab', ?, ?, 'f.md', 1, ?)`)
    .run(raw, type, ref, raw);

test('a version 3 database has its entries table rebuilt, so it accepts minna', () => {
  const file = path.join(dir, 'index.db');
  const old = new DatabaseSync(file);
  old.exec(V3_ENTRIES);
  insert(old, 'x', 'genki', 'Genki L8');
  old.exec('PRAGMA user_version = 3');
  old.close();

  const db = openDb(file);
  try {
    expect(version(db)).toBe(5);
    expect((db.prepare('SELECT COUNT(*) AS n FROM entries').get() as { n: number }).n).toBe(0);
    insert(db, 'y', 'minna', 'Minna no Nihongo L6');
    expect(() => insert(db, 'z', 'tobira', 'Tobira L1')).toThrow(/CHECK constraint/);
  } finally {
    db.close();
  }
});

test('a fresh database is version 5 and accepts a minna row', () => {
  const db = openDb(path.join(dir, 'fresh.db'));
  try {
    expect(version(db)).toBe(5);
    expect(() => insert(db, 'y', 'minna', 'Minna no Nihongo L6')).not.toThrow();
  } finally {
    db.close();
  }
});

test('a version 4 database has its entries table rebuilt, so it accepts song', () => {
  const file = path.join(dir, 'index.db');
  const old = new DatabaseSync(file);
  old.exec(V4_ENTRIES);
  insert(old, 'x', 'minna', 'Minna no Nihongo L6');
  old.exec('PRAGMA user_version = 4');
  old.close();

  const db = openDb(file);
  try {
    expect(version(db)).toBe(5);
    expect((db.prepare('SELECT COUNT(*) AS n FROM entries').get() as { n: number }).n).toBe(0);
    insert(db, 'y', 'song', '雨の日');
    expect(() => insert(db, 'z', 'tobira', 'Tobira L1')).toThrow(/CHECK constraint/);
  } finally {
    db.close();
  }
});
