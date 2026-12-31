import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import zlib from 'node:zlib';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { unpackEntry } from '../pack.js';
import type { DictEntry } from '../types.js';
import { BASE_URL, MINIMUMS, SOURCE_FILES, buildReference, download } from './build.js';
import { parseJmdict } from './jmdict.js';
import { JMDICT_XML, makeFixtureReference, writeDictSources } from '../../../tests/dictFixture.js';

const NONE = { entries: 0, kanji: 0, kanjiWithParts: 0, pairs: 0 };

let dir: string;
let open: DatabaseSync[] = [];

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dict-build-'));
});

afterEach(() => {
  for (const db of open) db.close();
  open = [];
  fs.rmSync(dir, { recursive: true, force: true });
});

function read(file: string) {
  const db = new DatabaseSync(file, { readOnly: true });
  open.push(db);
  const all = (sql: string) => db.prepare(sql).all().map((row) => ({ ...row }));
  const get = (sql: string) => all(sql)[0];
  const n = (sql: string) => (get(sql) as { n: number }).n;
  const meta = () => Object.fromEntries(all('SELECT key, value FROM meta').map((r) => [r.key, r.value])) as Record<string, string>;
  return { all, get, n, meta };
}

describe('buildReference', () => {
  test('stores what the readers read', async () => {
    const db = read(await makeFixtureReference(dir));

    expect(db.n('SELECT COUNT(*) AS n FROM entry')).toBe(17);
    expect(JSON.parse(db.get('SELECT data FROM entry WHERE seq = 1000010').data as string).kanji).toHaveLength(5);
    expect(db.all("SELECT seq FROM form_fold WHERE fold = 'らーめん' AND kind = 'r'")).toEqual([{ seq: 1000110 }]);
    expect(db.all("SELECT seq FROM form WHERE text = '気づく' AND kind = 'k' ORDER BY seq")).toEqual([{ seq: 1000120 }, { seq: 1000130 }]);
    expect(db.get("SELECT description FROM tag WHERE code = 'v1'")).toEqual({ description: 'Ichidan verb' });
    expect(db.n('SELECT COUNT(*) AS n FROM kanji')).toBe(6);
    expect(db.all("SELECT written, display FROM kanji_part WHERE kanji = '休' ORDER BY pos")).toEqual([{ written: '化', display: '亻' }, { written: '木', display: '木' }]);
    expect(db.get("SELECT display, strokes FROM part WHERE written = '化'")).toEqual({ display: '亻', strokes: 2 });
    expect(db.all("SELECT s.ja_id FROM sentence_link l JOIN sentence s ON s.id = l.sentence WHERE l.headword = '引き出し' ORDER BY l.rowid").map((r) => r.ja_id)).toEqual([100001, 100002, 100004]);

    const meta = db.meta();
    expect(meta).toMatchObject({ format: '1', names: '0', all_sentences: '0' });
    expect(JSON.parse(meta.sources)).toEqual([
      { name: 'JMdict', date: '2026-12-01', records: 17 }, { name: 'KANJIDIC2', date: '2026-12-02', records: 6 },
      { name: 'KRADFILE', date: '2026-11-20', records: 6 }, { name: 'RADKFILE', date: '2026-11-20', records: 35 },
      { name: 'Tanaka Corpus', date: '2026-11-21', records: 7 }]);
    expect(db.n("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'name'")).toBe(0);
  });

  test('stores entries packed, and a folded form only where it differs', async () => {
    const db = read(await makeFixtureReference(dir));
    const data = (seq: number) => db.get(`SELECT data FROM entry WHERE seq = ${seq}`).data as string;
    let drawer: DictEntry | undefined;
    await parseJmdict((async function* () { yield JMDICT_XML; })(), (e) => {
      if (e.seq === 1000010) drawer = e;
    });

    expect(db.all("SELECT seq FROM form_fold WHERE fold = 'ひきだし'")).toEqual([]);
    expect(db.all("SELECT text FROM form WHERE seq = 1000110 AND kind = 'r'")).toEqual([{ text: 'ラーメン' }]);
    expect(db.n("SELECT COUNT(*) AS n FROM pragma_table_info('form') WHERE name = 'fold'")).toBe(0);
    expect(data(1000100)).toBe(
      '{"readings":[{"text":"テレビ","pri":["gai1"]}],"senses":[{"pos":["n"],"gloss":["television","TV"],"misc":["abbr"]}]}',
    );
    expect(unpackEntry(1000010, data(1000010))).toEqual(drawer);
  });

  test('returns the sources and the size, and records when it was built', async () => {
    writeDictSources(path.join(dir, 'downloads'));
    const outFile = path.join(dir, 'reference.db');
    const result = await buildReference({
      downloadsDir: path.join(dir, 'downloads'), outFile, minimums: NONE, now: new Date('2026-12-05T06:07:08Z'),
    });

    const meta = read(outFile).meta();
    expect(meta.built_at).toBe('2026-12-05T06:07:08.000Z');
    expect(result.sources).toEqual(JSON.parse(meta.sources));
    expect(result.bytes).toBe(fs.statSync(outFile).size);
  });

  test('keeps every link when all sentences are asked for', async () => {
    const db = read(await makeFixtureReference(dir, { allSentences: true }));

    expect(db.n("SELECT COUNT(*) AS n FROM sentence_link WHERE headword = '引き出し'")).toBe(4);
    expect(db.meta().all_sentences).toBe('1');
  });

  test('adds the names when asked for', async () => {
    const db = read(await makeFixtureReference(dir, { names: true }));

    expect(db.n('SELECT COUNT(*) AS n FROM name')).toBe(2);
    expect(JSON.parse(db.get('SELECT data FROM name WHERE seq = 5000010').data as string)).toEqual({
      seq: 5000010, kanji: ['田中'], readings: ['たなか'], translations: [{ types: ['surname'], text: ['Tanaka'] }],
    });
    expect(db.all("SELECT seq, kind FROM name_form WHERE text = 'たなか'")).toEqual([{ seq: 5000010, kind: 'r' }]);
    expect(db.n('SELECT COUNT(*) AS n FROM name_form_fold')).toBe(0);
    const meta = db.meta();
    expect(meta.names).toBe('1');
    expect(JSON.parse(meta.sources)[5]).toEqual({ name: 'JMnedict', date: null, records: 2 });
  });

  test('counts the sentence pairs read, not the ones stored', async () => {
    const downloadsDir = path.join(dir, 'downloads');
    writeDictSources(downloadsDir);
    const examples = [1, 2, 3, 4, 5]
      .map((i) => `A: 紙${'。'.repeat(i)}\tPaper ${i}.#ID=${i}_${i}\nB: 紙(かみ)\n`)
      .join('');
    fs.writeFileSync(path.join(downloadsDir, SOURCE_FILES.examples), zlib.gzipSync(examples));
    const outFile = path.join(dir, 'reference.db');

    const { sources } = await buildReference({ downloadsDir, outFile, minimums: NONE });

    expect(sources.find((s) => s.name === 'Tanaka Corpus')?.records).toBe(5);
    expect(read(outFile).n('SELECT COUNT(*) AS n FROM sentence')).toBe(3);
  });

  test('refuses a build with too few records and leaves the earlier file', async () => {
    const outFile = await makeFixtureReference(dir);
    const before = fs.readFileSync(outFile);

    const build = buildReference({ downloadsDir: path.join(dir, 'downloads'), outFile, minimums: MINIMUMS });

    await expect(build).rejects.toThrow(/too few.*JMdict.*KANJIDIC2.*KRADFILE.*Tanaka Corpus/);
    expect(fs.readFileSync(outFile).equals(before)).toBe(true);
    expect(fs.existsSync(`${outFile}.tmp`)).toBe(false);
  });

  test('leaves the earlier file when a download is cut off', async () => {
    const outFile = await makeFixtureReference(dir);
    const before = fs.readFileSync(outFile);
    const jmdict = path.join(dir, 'downloads', SOURCE_FILES.jmdict);
    fs.truncateSync(jmdict, Math.floor(fs.statSync(jmdict).size / 2));

    const build = buildReference({ downloadsDir: path.join(dir, 'downloads'), outFile, minimums: NONE });

    await expect(build).rejects.toThrow();
    expect(fs.readFileSync(outFile).equals(before)).toBe(true);
    expect(fs.existsSync(`${outFile}.tmp`)).toBe(false);
  });
});

describe('download', () => {
  const FIVE = [SOURCE_FILES.jmdict, SOURCE_FILES.kanjidic, SOURCE_FILES.krad, SOURCE_FILES.radk, SOURCE_FILES.examples];
  const MODIFIED = 'Tue, 01 Dec 2026 23:30:00 GMT';

  function fakeFetch(failing?: string) {
    const requests: { url: string; agent: string | null }[] = [];
    const fetchFn: typeof fetch = async (input, init) => {
      const url = String(input);
      requests.push({ url, agent: new Headers(init?.headers).get('User-Agent') });
      const name = url.slice(BASE_URL.length);
      if (name === failing) return new Response('unavailable', { status: 503 });
      return new Response(`body of ${name}`, { headers: { 'Last-Modified': MODIFIED } });
    };
    return { requests, fetchFn };
  }

  const text = (name: string) => fs.readFileSync(path.join(dir, name), 'utf8');

  test.each([
    { names: false, files: FIVE },
    { names: true, files: [...FIVE, SOURCE_FILES.names] },
  ])('fetches each source file (names: $names)', async ({ names, files }) => {
    const { requests, fetchFn } = fakeFetch();

    await download(dir, names, fetchFn);

    expect(requests).toEqual(files.map((name) => ({ url: BASE_URL + name, agent: 'dictionary-build' })));
    for (const name of files) expect(text(name)).toBe(`body of ${name}`);
    expect(JSON.parse(text('dates.json'))).toEqual(Object.fromEntries(files.map((name) => [name, '2026-12-01'])));
    expect(fs.readdirSync(dir).sort()).toEqual([...files, 'dates.json'].sort());
  });

  test('names the file that failed and keeps its older copy and date', async () => {
    fs.writeFileSync(path.join(dir, SOURCE_FILES.krad), 'older copy');
    fs.writeFileSync(path.join(dir, 'dates.json'), JSON.stringify({ [SOURCE_FILES.krad]: '2026-10-01', [SOURCE_FILES.jmdict]: '2026-10-01' }));

    await expect(download(dir, false, fakeFetch(SOURCE_FILES.krad).fetchFn)).rejects.toThrow(SOURCE_FILES.krad);

    expect(text(SOURCE_FILES.krad)).toBe('older copy');
    expect(JSON.parse(text('dates.json'))).toEqual({
      [SOURCE_FILES.jmdict]: '2026-12-01', [SOURCE_FILES.kanjidic]: '2026-12-01', [SOURCE_FILES.krad]: '2026-10-01',
    });
  });
});
