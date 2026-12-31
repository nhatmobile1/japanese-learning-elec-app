import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { kataToHira } from '../../lib/japanese.js';
import { packEntry, packKanji } from '../pack.js';
import { createReferenceSchema } from '../schema.js';
import { REFERENCE_FORMAT } from '../types.js';
import { parseExamples, selectLinks } from './examples.js';
import { decodeEucJp, gunzipBuffer, gunzipText } from './io.js';
import { parseJmdict } from './jmdict.js';
import { parseKanjidic } from './kanji.js';
import { parseJmnedict } from './names.js';
import { combineParts, parseKrad, parseRadk } from './parts.js';

export const SOURCE_FILES = {
  jmdict: 'JMdict_e.gz',
  kanjidic: 'kanjidic2.xml.gz',
  krad: 'kradfile.gz',
  radk: 'radkfile.gz',
  examples: 'examples.utf.gz',
  names: 'JMnedict.xml.gz',
};
export const BASE_URL = 'https://www.edrdg.org/pub/Nihongo/';
export const MINIMUMS = { entries: 150_000, kanji: 10_000, kanjiWithParts: 5_000, pairs: 100_000 };

/** The dates of the downloads that do not carry one inside, by file name. */
const DATES_FILE = 'dates.json';

interface Source { name: string; date: string | null; records: number }

function readDates(downloadsDir: string): Record<string, string> {
  const file = path.join(downloadsDir, DATES_FILE);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
}

/** Inserts rows into `form` or `name_form`, and into its `_fold` table where folding changes the text. */
function formWriter(db: DatabaseSync, table: 'form' | 'name_form') {
  // OR IGNORE: an entry that lists a form twice, or two forms that fold alike, must not stop the build.
  const insert = db.prepare(`INSERT OR IGNORE INTO ${table} (text, kind, seq) VALUES (?, ?, ?)`);
  const insertFold = db.prepare(`INSERT OR IGNORE INTO ${table}_fold (fold, kind, seq) VALUES (?, ?, ?)`);
  const add = (seq: number, kind: 'k' | 'r', text: string) => {
    insert.run(text, kind, seq);
    const fold = kataToHira(text);
    if (fold !== text) insertFold.run(fold, kind, seq);
  };
  return (seq: number, kanji: string[], readings: string[]) => {
    for (const text of kanji) add(seq, 'k', text);
    for (const text of readings) add(seq, 'r', text);
  };
}

async function addWords(db: DatabaseSync, file: string): Promise<Source> {
  const insert = db.prepare('INSERT INTO entry (seq, data) VALUES (?, ?)');
  const addForms = formWriter(db, 'form');
  const { created, tags, count } = await parseJmdict(gunzipText(file), (e) => {
    insert.run(e.seq, packEntry(e));
    addForms(e.seq, e.kanji.map((k) => k.text), e.readings.map((r) => r.text));
  });
  const insertTag = db.prepare('INSERT INTO tag (code, description) VALUES (?, ?)');
  for (const [code, description] of tags) insertTag.run(code, description);
  return { name: 'JMdict', date: created, records: count };
}

async function addKanji(db: DatabaseSync, file: string): Promise<Source> {
  const insert = db.prepare('INSERT INTO kanji (literal, data) VALUES (?, ?)');
  const { created, count } = await parseKanjidic(gunzipText(file), (k) => {
    insert.run(k.literal, packKanji(k));
  });
  return { name: 'KANJIDIC2', date: created, records: count };
}

function addParts(db: DatabaseSync, downloadsDir: string, dates: Record<string, string>): Source[] {
  const read = (name: string) => decodeEucJp(gunzipBuffer(path.join(downloadsDir, name)));
  const krad = parseKrad(read(SOURCE_FILES.krad));
  const radk = parseRadk(read(SOURCE_FILES.radk));
  const { kanjiParts, parts } = combineParts(krad, radk);

  const insertPart = db.prepare('INSERT INTO part (written, display, strokes) VALUES (?, ?, ?)');
  for (const [written, { display, strokes }] of parts) insertPart.run(written, display, strokes);
  const insertKanjiPart = db.prepare('INSERT INTO kanji_part (kanji, pos, written, display) VALUES (?, ?, ?, ?)');
  for (const [literal, list] of kanjiParts) {
    list.forEach(({ written, display }, pos) => insertKanjiPart.run(literal, pos, written, display));
  }
  return [
    { name: 'KRADFILE', date: dates[SOURCE_FILES.krad] ?? null, records: krad.size },
    { name: 'RADKFILE', date: dates[SOURCE_FILES.radk] ?? null, records: radk.size },
  ];
}

function addExamples(db: DatabaseSync, file: string, date: string | null, keepAll: boolean): Source {
  const examples = parseExamples(gunzipBuffer(file).toString('utf8'));
  const { pairs, links } = selectLinks(examples, keepAll);

  // A sentence's id is its position among the stored pairs, counted from 1.
  const insertPair = db.prepare('INSERT INTO sentence (id, ja_id, en_id, ja, en) VALUES (?, ?, ?, ?, ?)');
  pairs.forEach((p, i) => insertPair.run(i + 1, p.jaId, p.enId, p.ja, p.en));
  const insertLink = db.prepare(
    'INSERT INTO sentence_link (headword, reading, seq, sense, form, checked, sentence) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  for (const l of links) {
    insertLink.run(l.headword, l.reading, l.seq, l.sense, l.form, Number(l.checked), l.pair + 1);
  }
  return { name: 'Tanaka Corpus', date, records: examples.length };
}

async function addNames(db: DatabaseSync, file: string, date: string | null): Promise<Source> {
  const insert = db.prepare('INSERT INTO name (seq, data) VALUES (?, ?)');
  const addForms = formWriter(db, 'name_form');
  const { count } = await parseJmnedict(gunzipText(file), (n) => {
    insert.run(n.seq, JSON.stringify(n));
    addForms(n.seq, n.kanji, n.readings);
  });
  return { name: 'JMnedict', date, records: count };
}

/** Throws when a source gave fewer records than a whole file holds. */
function checkCounts(sources: Source[], minimums: typeof MINIMUMS): void {
  const required: [string, number][] = [
    ['JMdict', minimums.entries],
    ['KANJIDIC2', minimums.kanji],
    ['KRADFILE', minimums.kanjiWithParts],
    ['Tanaka Corpus', minimums.pairs],
  ];
  const short = required.flatMap(([name, minimum]) => {
    const { records } = sources.find((s) => s.name === name)!;
    return records < minimum ? [`${name} ${records} (at least ${minimum})`] : [];
  });
  if (short.length > 0) throw new Error(`too few records: ${short.join(', ')}`);
}

/**
 * Builds the reference file from the downloads. It is written beside `outFile` and renamed over it
 * only when complete, so a failed build leaves the earlier file as it was.
 */
export async function buildReference(opts: {
  downloadsDir: string;
  outFile: string;
  names?: boolean;
  allSentences?: boolean;
  minimums?: typeof MINIMUMS;
  now?: Date;
}): Promise<{ sources: Source[]; bytes: number }> {
  const { downloadsDir, outFile, names = false, allSentences = false, minimums = MINIMUMS, now = new Date() } = opts;
  const source = (name: string) => path.join(downloadsDir, name);
  const tmp = `${outFile}.tmp`;
  const removeTmp = () => {
    for (const file of [tmp, `${tmp}-journal`]) fs.rmSync(file, { force: true });
  };

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  removeTmp();
  const db = new DatabaseSync(tmp);
  try {
    // Not db.ts's transaction(): the sources are read as streams, and it takes no async function.
    db.exec('BEGIN');
    createReferenceSchema(db, names);
    const dates = readDates(downloadsDir);
    const sources = [
      await addWords(db, source(SOURCE_FILES.jmdict)),
      await addKanji(db, source(SOURCE_FILES.kanjidic)),
      ...addParts(db, downloadsDir, dates),
      addExamples(db, source(SOURCE_FILES.examples), dates[SOURCE_FILES.examples] ?? null, allSentences),
    ];
    if (names) sources.push(await addNames(db, source(SOURCE_FILES.names), dates[SOURCE_FILES.names] ?? null));

    const insertMeta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)');
    insertMeta.run('format', String(REFERENCE_FORMAT));
    insertMeta.run('built_at', now.toISOString());
    insertMeta.run('sources', JSON.stringify(sources));
    insertMeta.run('names', names ? '1' : '0');
    insertMeta.run('all_sentences', allSentences ? '1' : '0');

    checkCounts(sources, minimums);
    db.exec('COMMIT');
    db.close();
    fs.renameSync(tmp, outFile);
    return { sources, bytes: fs.statSync(outFile).size };
  } catch (err) {
    if (db.isOpen) db.close();
    removeTmp();
    throw err;
  }
}

/** The UTC calendar date of an HTTP date, or null when there is none to read. */
function utcDate(header: string | null): string | null {
  const time = Date.parse(header ?? '');
  return Number.isNaN(time) ? null : new Date(time).toISOString().slice(0, 10);
}

/**
 * Downloads the source files into `downloadsDir`, stopping at the first that fails. A file is
 * replaced only once its body is complete, and `dates.json` is updated with each replacement.
 */
export async function download(downloadsDir: string, names: boolean, fetchFn: typeof fetch = fetch): Promise<void> {
  fs.mkdirSync(downloadsDir, { recursive: true });
  const dates = readDates(downloadsDir);
  const { names: namesFile, ...always } = SOURCE_FILES;
  for (const name of names ? [...Object.values(always), namesFile] : Object.values(always)) {
    const target = path.join(downloadsDir, name);
    let date: string | null;
    try {
      const res = await fetchFn(BASE_URL + name, { headers: { 'User-Agent': 'dictionary-build' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      date = utcDate(res.headers.get('Last-Modified'));
      fs.writeFileSync(`${target}.part`, Buffer.from(await res.arrayBuffer()));
      fs.renameSync(`${target}.part`, target);
    } catch (err) {
      throw new Error(`could not download ${name}: ${(err as Error).message}`, { cause: err });
    }
    if (date) dates[name] = date;
    else delete dates[name];
    fs.writeFileSync(path.join(downloadsDir, DATES_FILE), JSON.stringify(dates, null, 2));
  }
}
