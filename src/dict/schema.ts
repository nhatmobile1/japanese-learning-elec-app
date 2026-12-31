import type { DatabaseSync } from 'node:sqlite';

/**
 * The tables of the reference file. Those for names exist only when it holds names. `entry.data` and
 * `kanji.data` are packed (pack.ts). `form_fold` holds the hiragana spelling of the forms that it
 * changes, so a lookup by folded text X is the union of `form.text = X` and `form_fold.fold = X`.
 */
export function createReferenceSchema(db: DatabaseSync, names: boolean): void {
  db.exec(`
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE tag (code TEXT PRIMARY KEY, description TEXT NOT NULL);
    CREATE TABLE entry (seq INTEGER PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE form (text TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('k','r')), seq INTEGER NOT NULL,
                       PRIMARY KEY (text, kind, seq)) WITHOUT ROWID;
    CREATE TABLE form_fold (fold TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('k','r')), seq INTEGER NOT NULL,
                            PRIMARY KEY (fold, kind, seq)) WITHOUT ROWID;
    CREATE TABLE kanji (literal TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE kanji_part (kanji TEXT NOT NULL, pos INTEGER NOT NULL, written TEXT NOT NULL, display TEXT NOT NULL,
                             PRIMARY KEY (kanji, pos)) WITHOUT ROWID;
    CREATE TABLE part (written TEXT PRIMARY KEY, display TEXT NOT NULL, strokes INTEGER NOT NULL);
    CREATE TABLE sentence (id INTEGER PRIMARY KEY, ja_id INTEGER NOT NULL, en_id INTEGER NOT NULL, ja TEXT NOT NULL, en TEXT NOT NULL);
    CREATE TABLE sentence_link (headword TEXT NOT NULL, reading TEXT, seq INTEGER, sense INTEGER, form TEXT, checked INTEGER NOT NULL, sentence INTEGER NOT NULL);
    CREATE INDEX sentence_link_headword ON sentence_link(headword);
  `);
  if (!names) return;
  db.exec(`
    CREATE TABLE name (seq INTEGER PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE name_form (text TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('k','r')), seq INTEGER NOT NULL,
                            PRIMARY KEY (text, kind, seq)) WITHOUT ROWID;
    CREATE TABLE name_form_fold (fold TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('k','r')), seq INTEGER NOT NULL,
                                 PRIMARY KEY (fold, kind, seq)) WITHOUT ROWID;
  `);
}
