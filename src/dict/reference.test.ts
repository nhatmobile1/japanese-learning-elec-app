import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { openReference, type Reference } from './reference.js';
import { createReferenceSchema } from './schema.js';
import { makeFixtureReference } from '../../tests/dictFixture.js';

let dir: string;
let good: string;
let open: Reference[] = [];

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dict-ref-'));
  good = await makeFixtureReference(dir);
});

afterEach(() => {
  for (const ref of open) ref.close();
  open = [];
});

afterAll(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

function opened(primary: string, fallback: string | null, warn?: (message: string) => void): Reference | null {
  const ref = openReference(primary, fallback, warn);
  if (ref) open.push(ref);
  return ref;
}

describe('Reference', () => {
  test('reports what the file holds', () => {
    const ref = opened(good, null)!;
    expect(ref.file).toBe(good);
    expect(ref.info).toMatchObject({ dataDate: '2026-12-01', names: false, allSentences: false });
    expect(ref.info.sources[0]).toEqual({ name: 'JMdict', date: '2026-12-01', records: 17 });
  });

  test('dates the data by the build when JMdict has no date', () => {
    const file = path.join(dir, 'undated.db');
    fs.copyFileSync(good, file);
    const db = new DatabaseSync(file);
    db.prepare("UPDATE meta SET value = ? WHERE key = 'sources'").run(JSON.stringify([{ name: 'JMdict', date: null, records: 17 }]));
    db.prepare("UPDATE meta SET value = ? WHERE key = 'built_at'").run('2026-12-05T10:00:00.000Z');
    db.close();
    expect(opened(file, null)!.info).toMatchObject({ builtAt: '2026-12-05T10:00:00.000Z', dataDate: '2026-12-05' });
  });

  test('looks words up by exact text and by folded reading', () => {
    const ref = opened(good, null)!;
    expect(ref.seqsByText('辛い', 'k')).toEqual([1000060, 1000070]);
    expect(ref.seqsByText('らーめん', 'r')).toEqual([]);
    expect(ref.seqsByFoldedReading('らーめん')).toEqual([1000110]);
    // A reading already in hiragana has no folded row of its own.
    expect(ref.seqsByFoldedReading('かみ')).toEqual([1000020, 1000030, 1000040, 1000050]);
  });

  test('reads entries and kanji', () => {
    const ref = opened(good, null)!;
    expect(ref.entry(1000020)!.kanji[0].text).toBe('紙');
    expect(ref.entry(42)).toBeNull();
    expect(ref.kanji('休')!.strokes).toEqual([6]);
    expect(ref.kanji('々')).toBeNull();
  });

  test('lists the parts to show for a kanji', () => {
    const ref = opened(good, null)!;
    expect(ref.parts('休')).toEqual(['亻', '木']);
    expect(ref.parts('限')).toEqual(['阝', '艮']);
    expect(ref.parts('紙')).toEqual(['糸', '氏', '幺', '小']);
    expect(ref.parts('々')).toEqual([]);
  });

  test('lists each part once', () => {
    const file = path.join(dir, 'repeated.db');
    fs.copyFileSync(good, file);
    const db = new DatabaseSync(file);
    db.exec("INSERT INTO kanji_part (kanji, pos, written, display) VALUES ('休', 9, '化', '亻')");
    db.close();
    expect(opened(file, null)!.parts('休')).toEqual(['亻', '木']);
  });

  test('lists a headword\'s sentences best first', () => {
    const ref = opened(good, null)!;
    expect(ref.links('引き出し').map((l) => l.ja)).toEqual([
      'きれいなタオルは引き出しにありますよ。',
      '彼は引き出しを開けた。',
      '引き出しに鍵をかけた。',
    ]);
    expect(ref.links('テレビ')[0]).toMatchObject({ seq: 1000100, reading: null });
    expect(ref.links('髪')[0]).toEqual({
      headword: '髪', reading: 'かみ', seq: null, checked: false,
      ja: '髪を切りたい。', en: 'I want to cut my hair.',
    });
    expect(ref.links('ない')).toEqual([]);
  });

  test('puts the best sentence first whichever reading or entry it is filed under', () => {
    const file = path.join(dir, 'groups.db');
    const db = new DatabaseSync(file);
    createReferenceSchema(db, false);
    const meta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)');
    for (const [key, value] of [['format', '1'], ['built_at', '2026-12-05T10:00:00.000Z'], ['sources', '[]']]) meta.run(key, value);
    const sentence = db.prepare("INSERT INTO sentence (id, ja_id, en_id, ja, en) VALUES (?, 0, 0, ?, '')");
    const link = db.prepare('INSERT INTO sentence_link (headword, reading, checked, sentence) VALUES (?, ?, ?, ?)');
    const add = (id: number, ja: string, headword: string, reading: string | null, checked: number) => {
      sentence.run(id, ja);
      link.run(headword, reading, checked, id);
    };
    // Stored group by group, as the build does.
    add(1, '紙だ。', '紙', null, 0);
    add(2, 'これは白い紙です。', '紙', 'かみ', 1);
    add(5, '髪が長いですね。', '髪', null, 0);
    add(4, '髪が長い。', '髪', 'かみ', 0);
    add(3, '髪を切る。', '髪', 'カミ', 0);
    db.close();

    const ref = opened(file, null)!;
    expect(ref.links('紙').map((l) => l.ja)).toEqual(['これは白い紙です。', '紙だ。']);
    // Unchecked: the shorter first, then the earlier in the file.
    expect(ref.links('髪').map((l) => l.ja)).toEqual(['髪を切る。', '髪が長い。', '髪が長いですね。']);
  });
});

describe('openReference', () => {
  const missing = () => path.join(dir, 'missing.db');

  function write(name: string, data: Buffer): string {
    const file = path.join(dir, name);
    fs.writeFileSync(file, data);
    return file;
  }

  function otherFormat(): string {
    const file = path.join(dir, 'format-2.db');
    fs.copyFileSync(good, file);
    const db = new DatabaseSync(file);
    db.exec("UPDATE meta SET value = '2' WHERE key = 'format'");
    db.close();
    return file;
  }

  test('uses a usable primary without a warning', () => {
    const warn = vi.fn();
    expect(opened(good, missing(), warn)!.file).toBe(good);
    expect(warn).not.toHaveBeenCalled();
  });

  test('falls back when the primary is missing, and says so once', () => {
    const warn = vi.fn();
    expect(opened(missing(), good, warn)!.file).toBe(good);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain(missing());
    expect(warn.mock.calls[0][0]).toContain('is missing');
  });

  test.each([
    ['a zero-byte file', () => write('empty.db', Buffer.alloc(0)), 'is not a reference database'],
    ['random bytes', () => write('random.db', randomBytes(4096)), 'is not a reference database'],
    ['another format number', otherFormat, 'has format number 2'],
  ])('passes over %s', (_what, make, reason) => {
    const bad = make();
    const warn = vi.fn();
    expect(opened(bad, good, warn)!.file).toBe(good);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain(bad);
    expect(warn.mock.calls[0][0]).toContain(reason);
  });

  test('gives null when neither file is usable', () => {
    const warn = vi.fn();
    expect(opened(missing(), write('empty-too.db', Buffer.alloc(0)), warn)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
  });

  test('tries a fallback that is the primary only once', () => {
    const warn = vi.fn();
    expect(opened(missing(), missing(), warn)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
