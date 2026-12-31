import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { makeDictVault, makeFixtureReference } from '../../tests/dictFixture.js';
import { createApp, type AppOptions } from '../app.js';
import { openDb } from '../db.js';
import { indexVault, reindexFile } from '../indexer.js';
import { normalizeTerm } from '../lib/japanese.js';
import { listenWithRetry } from '../listen.js';
import { ChoiceStore } from './choices.js';
import { openReference, type Reference } from './reference.js';
import type { ReferenceInfo, WordReference } from './types.js';

const LESSON_FILE = 'Lessons/2025/2025-07.md';

interface ReviewPage {
  total: number;
  page: number;
  results: { normTerm: string; term: string; gloss: string | null; kind: string; occurrenceCount: number }[];
}

let referenceDir: string;
let reference: Reference;

beforeAll(async () => {
  referenceDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dict-api-reference-'));
  reference = openReference(await makeFixtureReference(referenceDir), null)!;
});

afterAll(() => {
  reference.close();
  fs.rmSync(referenceDir, { recursive: true, force: true });
});

let dir: string;
let vault: string;
let choicesFile: string;
let db: DatabaseSync;
let choices: ChoiceStore;
let app: ReturnType<typeof createApp>;

/** A fresh index, app and choices file. */
function setUp() {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dict-api-'));
  vault = path.join(dir, 'vault');
  choicesFile = path.join(dir, 'dictionary-choices.json');
  makeDictVault(vault);
  db = openDb(':memory:');
  indexVault(db, vault);
  choices = new ChoiceStore(choicesFile);
  app = createApp(db, { reference, choices });
}

function tearDown() {
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

const wordPath = (term: string) => '/api/word/' + encodeURIComponent(normalizeTerm(term));

async function get(term: string): Promise<WordReference | null> {
  const res = await app.request(wordPath(term));
  expect(res.status).toBe(200);
  return ((await res.json()) as { reference: WordReference | null }).reference;
}

/** The env `@hono/node-server` gives a request whose connection comes from `remoteAddress`. */
const peer = (remoteAddress: string) => ({ incoming: { socket: { remoteAddress } } });

function putRaw(term: string, body: string, headers: Record<string, string> = {}, env: object | undefined = peer('127.0.0.1')) {
  const init = { method: 'PUT', headers: { 'Content-Type': 'application/json', ...headers }, body };
  return app.request(wordPath(term) + '/dictionary-choice', init, env);
}

const put = (term: string, body: unknown, headers?: Record<string, string>, env?: object) =>
  putRaw(term, JSON.stringify(body), headers, env);

const review = async (q = '') => (await (await app.request('/api/dictionary-review' + q)).json()) as ReviewPage;

const statusReference = async (options?: AppOptions) =>
  ((await (await createApp(db, options).request('/api/status')).json()) as { reference: ReferenceInfo | null }).reference;

function rewriteLesson(from: string, to: string) {
  const file = path.join(vault, LESSON_FILE);
  const text = fs.readFileSync(file, 'utf8');
  expect(text).toContain(from);
  fs.writeFileSync(file, text.replace(from, to));
  reindexFile(db, vault, LESSON_FILE);
}

// These run top to bottom on one app.
describe('the dictionary API', () => {
  beforeAll(setUp);
  afterAll(tearDown);

  test('GET /api/word sends the entry, the example and the kanji of a vocabulary word', async () => {
    expect(await get('引き出し')).toMatchObject({
      match: 'auto', candidates: [],
      dictionary: { seq: 1000010, common: true, example: { ja: 'きれいなタオルは引き出しにありますよ。' } },
    });
    // Its only mention is the vocabulary line お引き出し, so the example is sent.
    expect((await get('引き出し'))!.kanji.map((k) => k.literal)).toEqual(['引', '出']);
    expect((await get('紙'))!.dictionary!.example).toBeNull(); // a line is nested under it
    expect((await get('髪'))!.dictionary!.example).toBeNull(); // a sentence mentions it
    expect((await get('テレビ'))!.dictionary!.example).toMatchObject({ ja: 'テレビを見ます。' });
    expect(await get('勉強する')).toMatchObject({
      match: 'auto', dictionary: { seq: 1000080, spelling: { form: '勉強', reading: 'べんきょう' } },
    });
  });

  test('GET /api/word sends the candidates of an ambiguous word', async () => {
    expect(await get('かみ')).toMatchObject({ match: 'ambiguous', dictionary: null, kanji: [] });
    expect((await get('かみ'))!.candidates.map((c) => c.seq)).toEqual([1000020, 1000030, 1000040, 1000050]);
    expect(await get('辛い')).toMatchObject({ match: 'ambiguous' });
  });

  test('GET /api/word says when there is no entry, and sends null for a grammar word or without a reference', async () => {
    expect(await get('たべもの')).toEqual({ match: 'none', dictionary: null, candidates: [], kanji: [] });
    expect(await get('倍')).toBeNull();
    const res = await createApp(db).request(wordPath('引き出し'));
    expect(((await res.json()) as { reference: unknown }).reference).toBeNull();
  });

  test('GET /api/status describes the reference file', async () => {
    const info = await statusReference({ reference, choices });
    expect(info).toMatchObject({ dataDate: '2026-12-01', names: false, allSentences: false });
    expect(info!.sources[0]).toEqual({ name: 'JMdict', date: '2026-12-01', records: 17 });
    expect(await statusReference()).toBeNull();
  });

  test('GET /api/word sends the forms of a verb and none for a noun or a word waiting for a choice', async () => {
    const study = (await get('勉強する'))!.dictionary!;
    expect(study.forms).toHaveLength(11);
    expect(study.forms![0]).toEqual({
      row: 'plain', affirmative: { text: '勉強する', reading: null }, negative: { text: '勉強しない', reading: null },
    });
    expect((await get('引き出し'))!.dictionary!.forms).toBeNull();
    expect((await get('辛い'))!.dictionary).toBeNull();
  });

  test('GET /api/dictionary-review lists the ambiguous words, newest first', async () => {
    expect(await review()).toMatchObject({ total: 2, page: 0 });
    expect((await review()).results.map((r) => r.normTerm)).toEqual(['かみ', '辛い']);
    expect((await review()).results[0]).toMatchObject({ term: 'かみ', gloss: 'paper, hair', kind: 'vocab', occurrenceCount: 1 });
    expect(await review('?page=1')).toMatchObject({ total: 2, page: 1, results: [] });
    expect(await (await createApp(db).request('/api/dictionary-review')).json()).toEqual({ total: 0, page: 0, results: [] });
  });

  test('PUT dictionary-choice saves an entry, or "none of these"', async () => {
    const ok = await put('かみ', { entry: 1000030 });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ match: 'chosen', dictionary: { seq: 1000030 } });
    expect(choices.get('かみ')).toBe(1000030);
    expect((await get('かみ'))!.candidates).toHaveLength(4); // still listed, so the choice can be changed
    expect((await review()).results.map((r) => r.normTerm)).toEqual(['辛い']);
    expect(await (await put('かみ', { entry: null })).json()).toMatchObject({ match: 'dismissed', dictionary: null });
    expect((await review()).total).toBe(1);
  });

  test('PUT dictionary-choice refuses another host or origin', async () => {
    expect((await put('辛い', { entry: 1000060 }, { Origin: 'https://evil.example' })).status).toBe(403);
    expect((await put('辛い', { entry: 1000060 }, { Host: 'evil.example:3456', Origin: 'http://evil.example:3456' })).status).toBe(403);
    expect((await put('辛い', { entry: 1000060 }, { Origin: 'null' })).status).toBe(403);
    expect((await put('辛い', { entry: 1000060 }, { Host: 'localhost:3456', Origin: 'http://localhost:9999' })).status).toBe(403);
    expect(choices.get('辛い')).toBeUndefined();
    expect((await put('辛い', { entry: 1000060 }, { Host: 'localhost:5173', Origin: 'http://localhost:5173' })).status).toBe(200);
    expect((await put('辛い', { entry: 1000060 }, { Host: '[::1]:3456', Origin: 'http://[::1]:3456' })).status).toBe(200);
    expect((await put('辛い', { entry: 1000060 }, { Host: '[::1]' })).status).toBe(200);
  });

  test('PUT dictionary-choice refuses a word without a choice to make, and a body that is not one', async () => {
    expect((await put('ない言葉', { entry: 1 })).status).toBe(404);
    expect((await put('倍', { entry: 1 })).status).toBe(404);
    expect((await put('引き出し', { entry: 1000010 })).status).toBe(409); // one candidate
    expect((await put('かみ', { entry: 1000010 })).status).toBe(400); // not a candidate
    for (const bad of ['{}', '{"entry":"1000020"}', '{"entry":1000020,"x":1}', '{"entry":1.5}', 'nonsense', '[]', 'null']) {
      expect((await putRaw('かみ', bad)).status, bad).toBe(400);
    }
    expect(choices.get('かみ')).toBeNull(); // as it was saved above
  });
});

describe('the dictionary API, each from a fresh start', () => {
  beforeEach(setUp);
  afterEach(tearDown);

  test('an app without a reference has no choice to save', async () => {
    app = createApp(db, { choices });
    expect((await put('かみ', { entry: 1000030 })).status).toBe(409);
    expect(fs.existsSync(choicesFile)).toBe(false);
  });

  test('a choices file that cannot be used is answered with 500 and left alone', async () => {
    fs.writeFileSync(choicesFile, 'not a choices file');
    app = createApp(db, { reference, choices: new ChoiceStore(choicesFile, () => {}) });
    expect((await put('かみ', { entry: 1000030 })).status).toBe(500);
    expect(fs.readFileSync(choicesFile, 'utf8')).toBe('not a choices file');
  });

  test('a save that fails, or has nowhere to go, is answered with 500', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      fs.mkdirSync(choicesFile); // the file cannot be renamed over a folder
      const failed = await put('かみ', { entry: 1000030 });
      expect(failed.status).toBe(500);
      // The reason names the file, so it goes to the log and not to the page.
      expect(await failed.json()).toEqual({ error: 'choice not saved' });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(/^\[server\] dictionary choice not saved: .*EISDIR/);
      expect(await get('かみ')).toMatchObject({ match: 'ambiguous' });
      app = createApp(db, { reference });
      expect((await put('かみ', { entry: 1000030 })).status).toBe(500);
    } finally {
      warn.mockRestore();
    }
  });

  test('a save from another device is refused, whatever its Host header says', async () => {
    app = createApp(db, { reference, choices, host: '0.0.0.0' });
    const save = (env: object) => put('かみ', { entry: 1000030 }, { Host: 'localhost:3456' }, env);
    choices.set('辛い', 1000060);
    const before = fs.readFileSync(choicesFile, 'utf8');
    const refused = await save(peer('192.168.1.20'));
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({ error: 'forbidden' });
    expect(fs.readFileSync(choicesFile, 'utf8')).toBe(before);
    expect((await save(peer('127.0.0.1'))).status).toBe(200);
  });

  test('a save whose sender is not known is refused', async () => {
    const init = { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{"entry":1000030}' };
    expect((await app.request(wordPath('かみ') + '/dictionary-choice', init)).status).toBe(403);
    expect((await put('かみ', { entry: 1000030 }, {}, { incoming: { socket: {} } })).status).toBe(403);
    expect(choices.get('かみ')).toBeUndefined();
  });

  test('a save over a real connection from this machine is accepted', async () => {
    const { port, server } = await listenWithRetry(app.fetch, '127.0.0.1', 0, 1);
    try {
      const res = await fetch(`http://127.0.0.1:${port}${wordPath('かみ')}/dictionary-choice`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{"entry":1000030}',
      });
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ match: 'chosen', dictionary: { seq: 1000030 } });
      expect(choices.get('かみ')).toBe(1000030);
    } finally {
      server.close();
    }
  });

  test('dictionary data that cannot be read leaves the notes of a word, and is warned about once', async () => {
    const broken = new Proxy({}, { get: () => () => { throw new Error('page damaged'); } }) as Reference;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      app = createApp(db, { reference: broken, choices });
      for (let i = 0; i < 2; i++) {
        const res = await app.request(wordPath('引き出し'));
        expect(res.status).toBe(200);
        const body = (await res.json()) as { reference: unknown; occurrences: unknown[] };
        expect(body.reference).toBeNull();
        expect(body.occurrences).toHaveLength(1);
      }
      expect(warn.mock.calls).toEqual([
        ['[server] dictionary data could not be read (page damaged): word pages show notes only'],
      ]);
    } finally {
      warn.mockRestore();
    }
  });

  test('the configured bind address is allowed as a host, and no other address is', async () => {
    app = createApp(db, { reference, choices, host: '100.64.0.5' });
    const from = (host: string) => ({ Host: host, Origin: `http://${host}` });
    expect((await put('かみ', { entry: 1000030 }, from('100.64.0.5:3456'))).status).toBe(200);
    expect((await put('かみ', { entry: 1000030 }, from('192.168.1.20:3456'))).status).toBe(403);
  });

  test('a configured IPv6 address is allowed in the brackets a Host header gives it', async () => {
    app = createApp(db, { reference, choices, host: 'fd00::5' });
    const from = (host: string) => ({ Host: host, Origin: `http://${host}` });
    expect((await put('かみ', { entry: 1000030 }, from('[fd00::5]:3456'))).status).toBe(200);
    expect((await put('かみ', { entry: 1000030 }, from('[fd00::6]:3456'))).status).toBe(403);
  });

  test('the review list follows a word that stops being ambiguous and starts again', async () => {
    expect((await review()).total).toBe(2);
    rewriteLesson('辛い - tough', '辛い - spicy');
    expect((await review()).total).toBe(1);
    rewriteLesson('辛い - spicy', '辛い - tough');
    expect((await review()).total).toBe(2);
  });

  test('the review list is worked out on the first request, and again only after a change', async () => {
    const lookups = vi.spyOn(reference, 'seqsByText');
    try {
      app = createApp(db, { reference, choices });
      expect(lookups).not.toHaveBeenCalled();
      await review();
      expect(lookups).toHaveBeenCalled();
      lookups.mockClear();
      await review('?page=1');
      expect(lookups).not.toHaveBeenCalled();
      choices.set('かみ', 1000030);
      expect((await review()).total).toBe(1);
      expect(lookups).toHaveBeenCalled();
    } finally {
      lookups.mockRestore();
    }
  });

  test('a saved choice sleeps while the word has one candidate, and wakes after', async () => {
    expect((await put('辛い', { entry: 1000060 })).status).toBe(200);
    rewriteLesson('辛い - tough', '辛い（つらい）- tough');
    expect(await get('辛い')).toMatchObject({ match: 'auto', dictionary: { seq: 1000070 } });
    rewriteLesson('辛い（つらい）- tough', '辛い - tough');
    expect(await get('辛い')).toMatchObject({ match: 'chosen', dictionary: { seq: 1000060 } });
  });

  test('a word with a percent sign is found on both routes', async () => {
    expect(await get('100%')).toEqual({ match: 'none', dictionary: null, candidates: [], kanji: [] });
    expect((await put('100%', { entry: 1 })).status).toBe(409);
  });
});

describe('the words that share a kanji', () => {
  const MORE = `---
month: 2025-08
---

## 2025-08-01

> [!example]+ Vocabulary
> -   出口（でぐち）- exit
> -   出る（でる）- to leave

> [!tip]+ Grammar & Patterns
> -   〜出す - to start doing

## 2025-08-02

> [!example]+ Vocabulary
> -   出口（でぐち）- exit
`;

  beforeEach(() => {
    setUp();
    fs.writeFileSync(path.join(vault, 'Lessons/2025/2025-08.md'), MORE);
    reindexFile(db, vault, 'Lessons/2025/2025-08.md');
  });
  afterEach(tearDown);

  test('lists the other vocabulary words with each kanji, most studied first', async () => {
    const drawer = (await get('引き出し'))!;
    expect(drawer.kanji.map((k) => [k.literal, k.words.map((w) => w.normTerm)])).toEqual([
      ['引', ['お引き出し']],
      // Two lessons first; then by norm_term. 〜出す is grammar and 引き出し is the page's own word.
      ['出', ['出口', 'お引き出し', '出る']],
    ]);
  });

  test('sends each word as the word list sends it', async () => {
    const list = (await (await app.request('/api/browse?kind=vocab&sort=frequency')).json()) as { results: { normTerm: string }[] };
    const drawer = (await get('引き出し'))!;
    expect(drawer.kanji[1].words).toEqual(
      ['出口', 'お引き出し', '出る'].map((term) => list.results.find((r) => r.normTerm === term)));
    expect(drawer.kanji[1].words[0]).toMatchObject({ term: '出口', reading: 'でぐち', gloss: 'exit', lessonCount: 2, occurrenceCount: 2 });
  });

  test('sends an empty list for a kanji no other word uses', async () => {
    expect((await get('紙'))!.kanji.map((k) => k.words)).toEqual([[]]);
  });
});
