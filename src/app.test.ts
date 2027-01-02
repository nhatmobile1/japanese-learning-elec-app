import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { createApp } from './app.js';
import { openDb } from './db.js';
import { indexVault, reindexFile } from './indexer.js';
import { makeFixtureVault, makeGrammarFixture } from '../tests/fixture.js';
import { makeMinnaVault } from '../tests/minnaVault.js';
import { makeSongVault, SONG } from '../tests/songVault.js';
import { loadGrammarPoints } from './grammar/load.js';
import { indexGrammarPoints } from './grammar/indexGrammar.js';
import { NoteStore } from './notes/store.js';
import { parseSong } from './songs/parseSong.js';
import { SongStore } from './songs/store.js';

let vault: string;
let grammarDir: string;
let db: DatabaseSync;
let app: ReturnType<typeof createApp>;

beforeAll(() => {
  vault = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-app-'));
  makeFixtureVault(vault);
  db = openDb(':memory:');
  indexVault(db, vault);
  grammarDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-grammar-'));
  makeGrammarFixture(grammarDir);
  indexGrammarPoints(db, loadGrammarPoints(grammarDir));
  app = createApp(db, { grammarDataPath: grammarDir, vaultPath: vault });
});

afterAll(() => {
  db.close();
  fs.rmSync(vault, { recursive: true, force: true });
  fs.rmSync(grammarDir, { recursive: true, force: true });
});

describe('GET /api/search', () => {
  test('returns ranked results', async () => {
    const res = await app.request('/api/search?q=refund');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { results: { term: string }[] };
    expect(body.results[0].term).toBe('還付');
  });

  test('empty query returns empty results, not an error', async () => {
    const res = await app.request('/api/search?q=');
    expect(res.status).toBe(200);
    expect(((await res.json()) as { results: unknown[] }).results).toHaveLength(0);
  });
});

describe('GET /api/word/:normTerm', () => {
  test('returns occurrences with children and mentions', async () => {
    const res = await app.request(`/api/word/${encodeURIComponent('還付')}`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      word: { term: string; occurrence_count: number };
      occurrences: { source_ref: string; children: unknown[] }[];
      mentions: { raw: string }[];
    };
    expect(body.word.term).toBe('還付');
    expect(body.occurrences).toHaveLength(2);
    // the sentence 還付（かんぷ）をもらいました and the child 税金の還付 mention it
    expect(body.mentions.length).toBeGreaterThanOrEqual(1);
  });

  test('a term that only appears as a nested line is still openable', async () => {
    // 税金の還付 exists only as a child of もう1年 — search surfaces it, so the
    // detail route must resolve it instead of 404ing.
    const res = await app.request(`/api/word/${encodeURIComponent('税金の還付')}`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      word: unknown;
      occurrences: { raw: string; parent: { raw: string; source_ref: string } | null }[];
    };
    expect(body.word).toBeNull();
    expect(body.occurrences).toHaveLength(1);
    expect(body.occurrences[0].raw).toBe('税金（ぜいきん）の還付（かんぷ）- tax refund');
    expect(body.occurrences[0].parent?.raw).toBe('もう1年（ねん）- one more year');
  });

  test('top-level occurrences carry parent: null', async () => {
    const res = await app.request(`/api/word/${encodeURIComponent('還付')}`);
    const body = (await res.json()) as { occurrences: { parent: unknown }[] };
    expect(body.occurrences.every((o) => o.parent === null)).toBe(true);
  });

  test('unknown word returns 404', async () => {
    const res = await app.request('/api/word/zzzzzz');
    expect(res.status).toBe(404);
  });

  test('terms containing a literal % do not crash the route', async () => {
    const res = await app.request(`/api/word/${encodeURIComponent('10%引き')}`);
    expect(res.status).toBe(404);
  });
});

describe('GET /api/status and /api/unparsed', () => {
  test('status reports counts', async () => {
    const body = (await (await app.request('/api/status')).json()) as {
      entryCount: number;
      wordCount: number;
      unparsedCount: number;
    };
    expect(body.entryCount).toBeGreaterThan(5);
    expect(body.wordCount).toBeGreaterThan(3);
    expect(body.unparsedCount).toBeGreaterThanOrEqual(1);
  });

  test('unparsed lists flagged lines', async () => {
    const body = (await (await app.request('/api/unparsed')).json()) as {
      rows: { reason: string }[];
    };
    expect(body.rows.some((r) => r.reason === 'bullet in unknown callout')).toBe(true);
  });
});

describe('GET /api/browse', () => {
  const terms = async (qs: string) => {
    const res = await app.request(`/api/browse?${qs}`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { total: number; results: { term: string }[] };
    return { total: body.total, list: body.results.map((r) => r.term) };
  };

  test('vocab recent: newest lesson first, textbook-only last', async () => {
    const { total, list } = await terms('kind=vocab&sort=recent');
    expect(list).toEqual(['還付', '流れる', 'もう1年', '雨']);
    expect(total).toBe(4);
  });

  test('vocab reading: あいうえお order, unreadable terms last', async () => {
    const { list } = await terms('kind=vocab&sort=reading');
    expect(list).toEqual(['雨', '還付', '流れる', 'もう1年']);
  });

  test('vocab frequency: most lessons first', async () => {
    const { list } = await terms('kind=vocab&sort=frequency');
    expect(list).toEqual(['還付', '流れる', 'もう1年', '雨']);
  });

  test('vocab chapter: Genki, then Quartet, lesson-only words last', async () => {
    const { list } = await terms('kind=vocab&sort=chapter');
    expect(list).toEqual(['雨', '流れる', '還付', 'もう1年']);
  });

  test('grammar view lists grammar points, recent first', async () => {
    const { total, list } = await terms('kind=grammar&sort=recent');
    expect(total).toBe(2);
    expect(list).toEqual(['〜倍', '〜させる']);
  });

  test('sentences: newest first with total', async () => {
    const res = await app.request('/api/browse?kind=sentence');
    const body = (await res.json()) as { total: number; results: { raw: string }[] };
    expect(body.total).toBe(1);
    expect(body.results[0].raw).toContain('もらいました');
  });

  test('invalid kind, invalid sort, and chapter-on-grammar are 400', async () => {
    expect((await app.request('/api/browse?kind=bogus')).status).toBe(400);
    expect((await app.request('/api/browse?kind=vocab&sort=bogus')).status).toBe(400);
    expect((await app.request('/api/browse?kind=grammar&sort=chapter')).status).toBe(400);
  });

  test('page past the end returns empty results', async () => {
    const res = await app.request('/api/browse?kind=vocab&sort=recent&page=7');
    const body = (await res.json()) as { results: unknown[] };
    expect(body.results).toEqual([]);
  });

  test('prototype-chain sort keys are rejected with 400', async () => {
    expect((await app.request('/api/browse?kind=vocab&sort=constructor')).status).toBe(400);
    expect((await app.request('/api/browse?kind=vocab&sort=hasOwnProperty')).status).toBe(400);
  });

  test('astronomical page numbers return empty results, not an error', async () => {
    const res = await app.request('/api/browse?kind=vocab&sort=recent&page=1e20');
    expect(res.status).toBe(200);
    expect(((await res.json()) as { results: unknown[] }).results).toEqual([]);
  });
});

describe('GET /api/grammar-points', () => {
  test('lists all points N5-first, null level last', async () => {
    const res = await app.request('/api/grammar-points');
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      total: number;
      results: { slug: string; jlptLevel: string | null; categories: string[] }[];
    };
    expect(body.total).toBe(4);
    expect(body.results[0].jlptLevel).toBe('N5'); // て Form
    expect(body.results[0].categories).toEqual(['Verb Form']);
  });

  test('null-level points sort last', async () => {
    const db2 = openDb(':memory:');
    indexGrammarPoints(db2, [
      { slug: 'zz-null', title: 'Unmapped Point', description: 'x', categories: [], source: 'tofugu', jlptLevel: null },
      { slug: 'aa-n1', title: 'An N1 Point', description: 'x', categories: [], source: 'tofugu', jlptLevel: 'N1' },
    ]);
    const app2 = createApp(db2);
    const body = (await (await app2.request('/api/grammar-points')).json()) as {
      results: { slug: string; jlptLevel: string | null }[];
    };
    expect(body.results.map((r) => r.slug)).toEqual(['aa-n1', 'zz-null']);
    db2.close();
  });

  test('level and category filters', async () => {
    const res = await app.request('/api/grammar-points?level=N4');
    const body = (await res.json()) as { results: { slug: string }[] };
    expect(body.results.map((r) => r.slug).sort()).toEqual(['saseru', 'te-shimau']);

    const res2 = await app.request(
      '/api/grammar-points?category=' + encodeURIComponent('Adjective Form'),
    );
    const body2 = (await res2.json()) as { results: { slug: string }[] };
    expect(body2.results.map((r) => r.slug)).toEqual(['adjective-suffix-sa']);
  });

  test('detail returns point + content blocks', async () => {
    const res = await app.request('/api/grammar-points/te-shimau');
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      point: { title: string; source: string };
      content: { content: { type: string }[] };
      lessonNotes: unknown[];
    };
    expect(body.point.title).toBe('〜てしまう・〜ちゃう');
    expect(body.content.content.some((b) => b.type === 'example')).toBe(true);
    expect(Array.isArray(body.lessonNotes)).toBe(true);
  });

  test('bad slug is 400, unknown slug is 404', async () => {
    expect((await app.request('/api/grammar-points/..%2F..%2Fetc')).status).toBe(400);
    expect((await app.request('/api/grammar-points/zzzz-none')).status).toBe(404);
  });

  test('detail lists matching vault notes as lessonNotes', async () => {
    const body = (await (await app.request('/api/grammar-points/saseru')).json()) as {
      lessonNotes: { normTerm: string; term: string }[];
    };
    expect(body.lessonNotes.map((n) => n.normTerm)).toEqual(['させる']);
  });

  test('lessonNotes carry each note’s sources and lesson count (final review M5)', async () => {
    const db2 = openDb(':memory:');
    indexGrammarPoints(db2, loadGrammarPoints(grammarDir));
    const sources = [{ sourceType: 'lesson', sourceRef: '2025-06-02' }, { sourceType: 'genki', sourceRef: 'Genki L13' }];
    db2.prepare(
      `INSERT INTO words (norm_term, term, reading, gloss, kind, occurrence_count, lesson_count, sources)
       VALUES ('させる', '〜させる', NULL, 'to make someone do', 'grammar', 4, 3, ?)`,
    ).run(JSON.stringify(sources));
    const body = (await (await createApp(db2).request('/api/grammar-points/saseru')).json()) as {
      lessonNotes: { normTerm: string; sources: unknown; lessonCount: number }[];
    };
    expect(body.lessonNotes).toMatchObject([{ normTerm: 'させる', sources, lessonCount: 3 }]);
    db2.close();
  });

  test('detail with no matching vault note has empty lessonNotes', async () => {
    const body = (await (await app.request('/api/grammar-points/te-form')).json()) as {
      lessonNotes: unknown[];
    };
    expect(body.lessonNotes).toEqual([]);
  });

  test('/api/word gains grammarRefs for a matching reference point', async () => {
    const body = (await (
      await app.request(`/api/word/${encodeURIComponent('させる')}`)
    ).json()) as { grammarRefs: { slug: string; title: string }[] };
    expect(body.grammarRefs.map((g) => g.slug)).toEqual(['saseru']);
  });

  test('/api/word without a reference match has empty grammarRefs', async () => {
    const body = (await (
      await app.request(`/api/word/${encodeURIComponent('還付')}`)
    ).json()) as { grammarRefs: unknown[] };
    expect(body.grammarRefs).toEqual([]);
  });
});

describe('GET /api/status additions', () => {
  test('counts match the browse totals', async () => {
    const s = (await (await app.request('/api/status')).json()) as { counts: Record<string, number> };
    for (const kind of ['vocab', 'grammar', 'sentence']) {
      const b = (await (await app.request(`/api/browse?kind=${kind}`)).json()) as { total: number };
      expect(s.counts[kind]).toBe(b.total);
    }
  });
  test('textbooks and vaultPath', async () => {
    const s = (await (await app.request('/api/status')).json()) as { textbooks: unknown; vaultPath: string };
    expect(s.textbooks).toEqual([{ name: 'Genki', count: 1 }, { name: 'Quartet I', count: 1 }]);
    expect(s.vaultPath).toBe(vault);
  });
  test('an empty index reports zeros and no textbooks', async () => {
    const empty = openDb(':memory:');
    const s = (await (await createApp(empty).request('/api/status')).json()) as { counts: unknown; textbooks: unknown; vaultPath: unknown };
    expect(s).toMatchObject({ counts: { vocab: 0, grammar: 0, sentence: 0 }, textbooks: [], vaultPath: null });
    empty.close();
  });
});

describe('GET /api/browse — all and textbook', () => {
  const get = async (qs: string) => { const r = await app.request('/api/browse?' + qs); return { status: r.status, body: (await r.json()) as { total: number; results: { term: string }[] } }; };
  test('kind=all is vocab plus grammar', async () => {
    const [all, v, g] = await Promise.all([get('kind=all'), get('kind=vocab'), get('kind=grammar')]);
    expect(all.body.total).toBe(v.body.total + g.body.total);
  });
  test('kind=all rejects chapter sort', async () => expect((await get('kind=all&sort=chapter')).status).toBe(400));
  test('textbook filter', async () => {
    expect((await get('kind=vocab&textbook=Genki')).body.results.map((r) => r.term)).toEqual(['雨']);
    expect((await get('kind=vocab&textbook=' + encodeURIComponent('Quartet I'))).body.results.map((r) => r.term)).toEqual(['流れる']);
    expect((await get('kind=vocab&textbook=Nope')).body).toMatchObject({ total: 0, results: [] });
    expect((await get('kind=grammar&textbook=Genki')).status).toBe(400);
  });
});
describe('GET /api/search — textbook', () => {
  const terms = async (qs: string) => ((await (await app.request('/api/search?' + qs)).json()) as { results: { term: string }[] }).results.map((r) => r.term);
  test('limits hits to the textbook', async () => {
    expect(await terms('q=flow&textbook=' + encodeURIComponent('Quartet I'))).toContain('流れる');
    expect(await terms('q=flow&textbook=Genki')).toEqual([]);
  });
});

describe('vault grammar notes', () => {
  let store: NoteStore;
  let withNotes: ReturnType<typeof createApp>;

  beforeAll(() => {
    store = new NoteStore();
    store.load(vault);
    withNotes = createApp(db, { grammarDataPath: grammarDir, vaultPath: vault, notes: store });
  });

  const get = async (url: string) => (await withNotes.request(url)).json() as Promise<any>;
  const hits = async (q: string, extra = '') =>
    (await get('/api/search?q=' + encodeURIComponent(q) + extra)).results as { kind: string; slug?: string }[];

  test('the list puts notes first, by title', async () => {
    const list = await get('/api/grammar-points');
    expect(list.results.slice(0, 2)).toMatchObject([
      { slug: 'note-causative', source: 'notes', jlptLevel: null },
      { slug: 'note-counters', source: 'notes', jlptLevel: null },
    ]);
    expect(list.total).toBe(6); // 4 fixture points + 2 notes
    expect(list.results).toHaveLength(6);
  });

  test('a level or category filter leaves notes out', async () => {
    for (const filter of ['level=N5', 'category=' + encodeURIComponent('Verb Form')]) {
      const list = await get('/api/grammar-points?' + filter);
      expect(list.results.length).toBeGreaterThan(0);
      expect(list.results.some((r: { source: string }) => r.source === 'notes')).toBe(false);
    }
  });

  test('a note page serves its blocks and file', async () => {
    const page = await get('/api/grammar-points/note-counters');
    expect(page.point).toEqual({
      slug: 'note-counters',
      title: '助数詞 — Counters',
      description: 'Counting things',
      categories: [],
      source: 'notes',
      jlptLevel: null,
      file: 'grammar/counters.md',
    });
    expect(page.content.content.some((b: { type: string; header?: boolean }) => b.type === 'table' && b.header)).toBe(true);
    expect(page.lessonNotes).toEqual([]);
  });

  test('a note slug the store does not hold is 404', async () => {
    expect((await withNotes.request('/api/grammar-points/note-gone')).status).toBe(404);
    const other = new NoteStore();
    other.load(vault);
    const removed = createApp(db, { notes: other });
    expect((await removed.request('/api/grammar-points/note-counters')).status).toBe(200);
    other.remove('grammar/counters.md');
    expect((await removed.request('/api/grammar-points/note-counters')).status).toBe(404);
  });

  test('chart rows come last, only in the all scope with no textbook', async () => {
    expect((await hits('ひき')).at(-1)).toMatchObject({ kind: 'chart-row', slug: 'note-counters' });
    for (const extra of ['&kind=vocab', '&kind=sentence', '&kind=grammar', '&textbook=Genki']) {
      expect((await hits('ひき', extra)).some((r) => r.kind === 'chart-row')).toBe(false);
    }
  });

  test('note pages are search hits in the all and grammar scopes only', async () => {
    const found = async (extra: string) => (await hits('counters', extra)).some((r) => r.slug === 'note-counters');
    expect(await found('')).toBe(true);
    expect(await found('&kind=grammar')).toBe(true);
    for (const extra of ['&kind=vocab', '&kind=sentence', '&textbook=Genki']) {
      expect(await found(extra)).toBe(false);
    }
  });

  test('without a note store, notes are nowhere', async () => {
    for (const notes of [undefined, null]) {
      const plain = createApp(db, { grammarDataPath: grammarDir, notes });
      const list = (await (await plain.request('/api/grammar-points')).json()) as { total: number };
      expect(list.total).toBe(4);
      expect((await plain.request('/api/grammar-points/note-counters')).status).toBe(404);
      const s = (await (await plain.request('/api/search?q=' + encodeURIComponent('ひき'))).json()) as { results: unknown[] };
      expect(s.results).toEqual([]);
    }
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

  const get = async <T>(url: string) => (await (await createApp(d).request(url)).json()) as T;

  test('status counts the three textbooks, by name', async () => {
    const body = await get<{ textbooks: unknown }>('/api/status');
    expect(body.textbooks).toEqual([{ name: 'Genki', count: 2 }, { name: 'Minna no Nihongo', count: 3 }, { name: 'Quartet I', count: 2 }]);
  });

  test('browse by Minna no Nihongo: its lesson order, lesson 6 before lesson 31', async () => {
    const body = await get<{ results: { normTerm: string }[] }>(
      '/api/browse?kind=vocab&textbook=Minna%20no%20Nihongo&sort=chapter',
    );
    expect(body.results.map((r) => r.normTerm)).toEqual(['食べる', 'ないふ', '続ける']);
  });

  test('the word page lists the Minna no Nihongo source beside Genki', async () => {
    const body = await get<{ word: { sources: string } }>(`/api/word/${encodeURIComponent('食べる')}`);
    expect(JSON.parse(body.word.sources)).toEqual([
      { sourceType: 'genki', sourceRef: 'Genki L8' },
      { sourceType: 'minna', sourceRef: 'Minna no Nihongo L6' },
    ]);
  });
});

describe('songs', () => {
  let dir: string;
  let d: DatabaseSync;
  let store: SongStore;
  let sapp: ReturnType<typeof createApp>;

  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-songs-'));
    makeFixtureVault(dir);
    makeSongVault(dir);
    fs.writeFileSync(
      path.join(dir, 'Songs/second.md'),
      '# 雨の日\n\n> [!quote]\n> - あ\n\n> [!example]\n> - 忘れる（わすれる）- to leave behind\n',
    );
    d = openDb(':memory:');
    indexVault(d, dir);
    store = new SongStore();
    store.load(dir);
    // Put the earlier file in last, so that only the file tie-break can list it first.
    store.remove('Songs/rainy-day.md');
    store.update(dir, 'Songs/rainy-day.md');
    sapp = createApp(d, { vaultPath: dir, songs: store });
  });
  afterAll(() => {
    d.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const get = async <T>(url: string) => (await (await sapp.request(url)).json()) as T;

  test('GET /api/songs lists every song, two with one title included (Review Focus 4)', async () => {
    const body = await get<{ total: number; results: Record<string, unknown>[] }>('/api/songs');
    expect(body.total).toBe(2);
    expect(body.results.map((s) => [s.slug, s.title, s.file, s.lineCount, s.wordCount])).toEqual([
      ['song-rainy-day', '雨の日', 'Songs/rainy-day.md', 3, 4],
      ['song-second', '雨の日', 'Songs/second.md', 1, 1],
    ]);
    expect(body.results[0]).toMatchObject({ titleRuby: '雨（あめ）の日（ひ）', titleReading: 'あめのひ', artist: 'うたう人（ひと）' });
    expect(body.results[0]).not.toHaveProperty('stanzas');
  });

  test('GET /api/songs/:slug gives the sheet and the word lines in file order', async () => {
    const body = await get<{ song: unknown; stanzas: unknown; words: { raw: string; gloss: string; kind: string; word: Record<string, unknown> | null }[] }>('/api/songs/song-rainy-day');
    expect(body.song).toMatchObject({ slug: 'song-rainy-day', title: '雨の日', file: 'Songs/rainy-day.md', wordCount: 4 });
    expect(body.stanzas).toEqual(parseSong(SONG, 'rainy-day.md').stanzas);
    expect(body.words.map((w) => [w.raw, w.gloss, w.kind, w.word?.normTerm])).toEqual([
      ['雨（あま）- rain (as sung)', 'rain (as sung)', 'vocab', '雨'],
      ['忘れる（わすれる）- to forget', 'to forget', 'vocab', '忘れる'],
      ['流れる（ながれる）- to drift', 'to drift', 'vocab', '流れる'],
      ['〜ている - is doing', 'is doing', 'grammar', 'ている'],
    ]);
    // The row opens the word as the lists carry it: the notes' main line, not the song's.
    expect(body.words[0].word).toMatchObject({ term: '雨', reading: 'あめ', kind: 'vocab' });
  });

  test('a bad address is refused, an unknown one is not found, and no store means no songs', async () => {
    expect((await sapp.request('/api/songs/Song_1')).status).toBe(400);
    expect((await sapp.request('/api/songs/song-none')).status).toBe(404);
    expect((await createApp(d).request('/api/songs/song-rainy-day')).status).toBe(404);
    expect(await (await createApp(d).request('/api/songs')).json()).toEqual({ total: 0, results: [] });
  });

  test('a word names each of its songs by file (Review Focus 4)', async () => {
    const url = '/api/word/' + encodeURIComponent('忘れる');
    const body = await get<{ songs: unknown; occurrences: { source_type: string }[] }>(url);
    expect(body.songs).toEqual([
      { file: 'Songs/rainy-day.md', slug: 'song-rainy-day', title: '雨の日' },
      { file: 'Songs/second.md', slug: 'song-second', title: '雨の日' },
    ]);
    expect(body.occurrences.filter((o) => o.source_type === 'song')).toHaveLength(2);
    expect((await get<{ songs: unknown }>('/api/word/' + encodeURIComponent('還付'))).songs).toEqual([]);
    expect(((await (await createApp(d).request(url)).json()) as { songs: unknown }).songs).toEqual([]);
  });

  // The next three change the store and the vault: keep them last.
  test('a line whose song has no page names no song (Review Focus 4)', async () => {
    store.remove('Songs/second.md');
    const body = await get<{ songs: { file: string }[] }>('/api/word/' + encodeURIComponent('忘れる'));
    expect(body.songs.map((s) => s.file)).toEqual(['Songs/rainy-day.md']);
  });

  test('/api/unparsed covers song files', async () => {
    fs.writeFileSync(path.join(dir, 'Songs/bad.md'), '> [!quote]\n> - あ\n>     - nested\n');
    reindexFile(d, dir, 'Songs/bad.md');
    const body = await get<{ rows: { file: string; line: number; reason: string }[] }>('/api/unparsed');
    expect(body.rows.filter((r) => r.file === 'Songs/bad.md')).toMatchObject([{ line: 3, reason: 'nested bullet in lyrics' }]);
  });

  test('GET /api/songs/:slug answers word: null for a line with no term', async () => {
    fs.writeFileSync(
      path.join(dir, 'Songs/no-term.md'),
      '> [!example]\n> - （あめ）- only a reading\n> - 忘れる（わすれる）- to forget\n',
    );
    reindexFile(d, dir, 'Songs/no-term.md');
    store.update(dir, 'Songs/no-term.md');
    const body = await get<{ words: { raw: string; gloss: string; word: { normTerm: string } | null }[] }>('/api/songs/song-no-term');
    expect(body.words).toMatchObject([
      { raw: '（あめ）- only a reading', gloss: 'only a reading', word: null },
      { raw: '忘れる（わすれる）- to forget', gloss: 'to forget', word: { normTerm: '忘れる' } },
    ]);
  });
});
