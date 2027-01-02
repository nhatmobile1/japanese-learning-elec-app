import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { openDb } from './db.js';
import { indexVault, reindexFile, removeFile, routeFile } from './indexer.js';
import { makeFixtureVault } from '../tests/fixture.js';
import { makeMinnaVault } from '../tests/minnaVault.js';
import { makeSongVault, SONG_FILE, SONG_TITLE } from '../tests/songVault.js';

let vault: string;
let db: DatabaseSync;

beforeAll(() => {
  vault = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-fixture-'));
  makeFixtureVault(vault);
  db = openDb(':memory:');
  indexVault(db, vault);
});

afterAll(() => {
  db.close();
  fs.rmSync(vault, { recursive: true, force: true });
});

describe('routeFile', () => {
  test('routes regardless of path casing (Obsidian vaults get renamed)', () => {
    expect(routeFile('Lessons/2025/2025-07.md')).toBe('lesson');
    expect(routeFile('lessons/2025/2025-07.md')).toBe('lesson');
    expect(routeFile('Vocabulary/Genki/Genki-L08.md')).toBe('textbook');
    expect(routeFile('vocabulary/genki/genki-l08.md')).toBe('textbook');
    expect(routeFile('Grammar/Grammar-Quick-Reference.md')).toBe('grammar');
    expect(routeFile('grammar/grammar-quick-reference.md')).toBe('grammar');
    expect(routeFile('japanese-frequency.txt')).toBe(null);
  });
});

describe('indexVault', () => {
  test('indexes lesson, textbook, and grammar entries; skips _files and index files', () => {
    const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
    // 6 top-level lesson entries (4 vocab incl duplicate 還付, 1 sentence, 1 grammar) + 1 child
    expect(count(`SELECT COUNT(*) AS n FROM entries WHERE source_type = 'lesson'`)).toBe(7);
    expect(count(`SELECT COUNT(*) AS n FROM entries WHERE source_type = 'quartet'`)).toBe(1);
    expect(count(`SELECT COUNT(*) AS n FROM entries WHERE source_type = 'genki'`)).toBe(1);
    expect(count(`SELECT COUNT(*) AS n FROM entries WHERE source_type = 'grammar-note'`)).toBe(1);
  });

  test('children carry parent_id', () => {
    const child = db
      .prepare(`SELECT * FROM entries WHERE gloss = 'tax refund'`)
      .get() as { parent_id: number | null };
    expect(child.parent_id).not.toBe(null);
  });

  test('unknown-callout bullets land in unparsed', () => {
    const rows = db.prepare(`SELECT * FROM unparsed`).all() as { reason: string }[];
    expect(rows.some((r) => r.reason === 'bullet in unknown callout')).toBe(true);
  });

  test('words groups across sources: 流れる has lesson + quartet occurrences', () => {
    const w = db
      .prepare(`SELECT * FROM words WHERE term = '流れる'`)
      .get() as { occurrence_count: number; sources: string; lesson_count: number };
    expect(w.occurrence_count).toBe(2);
    expect(w.lesson_count).toBe(1);
    const sources = JSON.parse(w.sources) as { sourceType: string; sourceRef: string }[];
    expect(sources.map((s) => s.sourceType).sort()).toEqual(['lesson', 'quartet']);
  });

  test('words tracks first/last seen lesson dates for repeated word', () => {
    const w = db
      .prepare(`SELECT * FROM words WHERE term = '還付'`)
      .get() as { occurrence_count: number; first_seen: string; last_seen: string };
    expect(w.occurrence_count).toBe(2);
    expect(w.first_seen).toBe('2025-06-01');
    expect(w.last_seen).toBe('2025-06-02');
  });
});

describe('words sort metadata', () => {
  const get = (sql: string) =>
    db.prepare(sql).get() as {
      kind: string;
      reading_sort: string | null;
      chapter_sort: string | null;
    };

  test('kind is the dominant kind of the group', () => {
    expect(get(`SELECT kind FROM words WHERE term = '還付'`).kind).toBe('vocab');
    expect(get(`SELECT kind FROM words WHERE norm_term = '倍'`).kind).toBe('grammar');
  });

  test('reading_sort uses the reading, falls back to kana-only norm terms, else NULL', () => {
    expect(get(`SELECT reading_sort FROM words WHERE term = '還付'`).reading_sort).toBe('かんぷ');
    // The grammar-note bullet 〜させる has no furigana; its norm_term させる is kana-only.
    expect(get(`SELECT reading_sort FROM words WHERE norm_term = 'させる'`).reading_sort).toBe('させる');
    // もう1年 has no kana rendering (digit + kanji) → NULL, sorted last.
    expect(get(`SELECT reading_sort FROM words WHERE term = 'もう1年'`).reading_sort).toBe(null);
  });

  test('chapter_sort derives from the first textbook source', () => {
    expect(get(`SELECT chapter_sort FROM words WHERE term = '雨'`).chapter_sort).toBe('1-08');
    expect(get(`SELECT chapter_sort FROM words WHERE term = '流れる'`).chapter_sort).toBe('2-05');
    expect(get(`SELECT chapter_sort FROM words WHERE term = '還付'`).chapter_sort).toBe(null);
  });

  test('a Genki greetings word sorts as chapter 0, before Lesson 1 (final review M8)', () => {
    const v = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-greetings-'));
    const write = (rel: string, chapter: string, line: string) => {
      fs.mkdirSync(path.dirname(path.join(v, rel)), { recursive: true });
      fs.writeFileSync(path.join(v, rel),
        `---\ntextbook: Genki 3rd Edition\nchapter: ${chapter}\n---\n\n## S\n\n> [!example]+ Vocabulary\n> -   ${line}\n`);
    };
    write('Vocabulary/Genki/Genki-G.md', 'G', '挨拶（あいさつ） - greeting');
    write('Vocabulary/Genki/Genki-L01.md', 'L1', '先（さき） - ahead');
    const d = openDb(':memory:');
    try {
      indexVault(d, v);
      const rows = d.prepare('SELECT term, chapter_sort FROM words ORDER BY chapter_sort').all();
      expect(rows).toEqual([{ term: '挨拶', chapter_sort: '1-00' }, { term: '先', chapter_sort: '1-01' }]);
    } finally {
      d.close();
      fs.rmSync(v, { recursive: true, force: true });
    }
  });
});

describe('reindexFile / removeFile', () => {
  test('reindexing a changed file replaces its rows', () => {
    const rel = 'Vocabulary/Genki/Genki-L08.md';
    const p = path.join(vault, rel);
    fs.writeFileSync(
      p,
      fs.readFileSync(p, 'utf8') + '> -   曇り（くもり） - cloudy weather *n.*\n',
    );
    reindexFile(db, vault, rel);
    const n = (db.prepare(`SELECT COUNT(*) AS n FROM entries WHERE source_type = 'genki'`).get() as { n: number }).n;
    expect(n).toBe(2);
  });

  test('removeFile deletes rows and rebuilds words', () => {
    removeFile(db, 'Vocabulary/Quartet-1/Quartet-L05.md');
    const w = db.prepare(`SELECT * FROM words WHERE term = '流れる'`).get() as { occurrence_count: number };
    expect(w.occurrence_count).toBe(1);
  });
});

describe('Minna no Nihongo', () => {
  let dir: string;
  let d: DatabaseSync;
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-minna-'));
    makeMinnaVault(dir);
    d = openDb(':memory:');
    indexVault(d, dir);
  });
  afterAll(() => {
    d.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const sortOf = (normTerm: string) =>
    (d.prepare('SELECT chapter_sort FROM words WHERE norm_term = ?').get(normTerm) as { chapter_sort: string }).chapter_sort;

  test('chapter_sort: Genki first, then Quartet; Minna no Nihongo is prefix 3', () => {
    expect(sortOf('ないふ')).toBe('3-06');
    expect(sortOf('食べる')).toBe('1-08');
    // The first textbook source in file order wins: minna/ is read before quartet-1/.
    expect(sortOf('続ける')).toBe('3-31');
    expect(sortOf('流れる')).toBe('2-05');
  });
});

describe('songs', () => {
  let dir: string;
  let d: DatabaseSync;
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-song-'));
    makeFixtureVault(dir);
    makeSongVault(dir);
    d = openDb(':memory:');
    indexVault(d, dir);
  });
  afterAll(() => {
    d.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const count = (sql: string) => (d.prepare(sql).get() as { n: number }).n;
  const word = (t: string) => d.prepare('SELECT * FROM words WHERE norm_term = ?').get(t) as Record<string, unknown> | undefined;
  const sources = (t: string) => JSON.parse(word(t)!.sources as string) as { sourceType: string; sourceRef: string }[];

  test('routeFile: a .md file directly in songs/, in any letter case', () => {
    expect(routeFile('songs/rainy-day.md')).toBe('song');
    expect(routeFile('Songs/花火.md')).toBe('song');
    expect(routeFile('songs/live/rainy-day.md')).toBe(null);
    expect(routeFile('songs/notes.txt')).toBe(null);
  });

  test('word lines are indexed under the source type song; the sheet is not', () => {
    const rows = d
      .prepare(`SELECT term, kind, source_ref, parent_id IS NOT NULL AS nested FROM entries WHERE source_type = 'song' ORDER BY line`)
      .all() as { term: string; kind: string; source_ref: string; nested: number }[];
    expect(rows.map((r) => [r.term, r.kind, r.nested])).toEqual([
      ['雨', 'vocab', 0], ['忘れる', 'vocab', 0], ['かさを忘れた', 'vocab', 1], ['流れる', 'vocab', 0], ['〜ている', 'grammar', 0],
    ]);
    expect(rows.every((r) => r.source_ref === SONG_TITLE)).toBe(true);
    expect(count(`SELECT COUNT(*) AS n FROM entries WHERE file = '${SONG_FILE}' AND kind = 'sentence'`)).toBe(0);
    expect(count(`SELECT COUNT(*) AS n FROM unparsed WHERE file = '${SONG_FILE}'`)).toBe(0);
  });

  test('a song line is never the main line of a word the other notes have', () => {
    // Songs/ sorts before Vocabulary/, so the song's 雨（あま） is met before Genki's 雨（あめ）.
    const genki = d.prepare(`SELECT term, reading, gloss FROM entries WHERE source_type = 'genki'`).get() as Record<string, unknown>;
    expect(word('雨')).toMatchObject({ ...genki, reading: 'あめ', kind: 'vocab', occurrence_count: 2, lesson_count: 0, reading_sort: 'あめ' });
    expect(word('流れる')).toMatchObject({ gloss: 'flowing', occurrence_count: 3, lesson_count: 1 });
  });

  test('songs come last in a word\'s sources, after textbooks and lessons', () => {
    expect(sources('流れる').map((s) => s.sourceType)).toEqual(['quartet', 'lesson', 'song']);
    expect(sources('雨').map((s) => s.sourceType)).toEqual(['genki', 'song']);
    expect(sources('雨').at(-1)).toEqual({ sourceType: 'song', sourceRef: SONG_TITLE });
  });

  test('a word that is only in a song takes its line and its kind from the song', () => {
    expect(word('忘れる')).toMatchObject({
      term: '忘れる', reading: 'わすれる', gloss: 'to forget', kind: 'vocab',
      occurrence_count: 1, lesson_count: 0, first_seen: null, last_seen: null, chapter_sort: null,
    });
    expect(sources('忘れる')).toEqual([{ sourceType: 'song', sourceRef: SONG_TITLE }]);
    expect(word('ている')).toMatchObject({ term: '〜ている', kind: 'grammar' });
  });

  test('an index left at version 4 is rebuilt in full at the next start', () => {
    const oldDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-old-'));
    try {
      const file = path.join(oldDir, 'index.db');
      const old = openDb(file);
      indexVault(old, dir);
      old.exec('PRAGMA user_version = 4');
      old.close();
      const again = openDb(file);
      const n = (sql: string) => (again.prepare(sql).get() as { n: number }).n;
      expect(n('SELECT COUNT(*) AS n FROM entries')).toBe(0);
      indexVault(again, dir);
      expect(n('SELECT COUNT(*) AS n FROM entries')).toBe(count('SELECT COUNT(*) AS n FROM entries'));
      expect(n('SELECT COUNT(*) AS n FROM words')).toBe(count('SELECT COUNT(*) AS n FROM words'));
      again.close();
    } finally {
      fs.rmSync(oldDir, { recursive: true, force: true });
    }
  });

  // The next two change the vault: keep them last.
  test('song lines never decide the kind of a word the other notes have', () => {
    fs.writeFileSync(path.join(dir, 'Songs/second.md'), '# Second\n\n> [!tip]\n> - 雨 - one\n> - 雨 - two\n> - 雨 - three\n');
    reindexFile(d, dir, 'Songs/second.md');
    // Five lines, two of them vocabulary: the majority over all lines would say grammar.
    expect(word('雨')).toMatchObject({ kind: 'vocab', occurrence_count: 5 });
  });

  test('removing a song file takes its words away', () => {
    removeFile(d, SONG_FILE);
    expect(word('忘れる')).toBeUndefined();
    expect(sources('流れる').map((s) => s.sourceType)).toEqual(['quartet', 'lesson']);
  });
});
