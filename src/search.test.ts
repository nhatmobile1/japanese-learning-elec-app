import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { openDb } from './db.js';
import { indexVault } from './indexer.js';
import { search, textbookWords } from './search.js';
import { makeFixtureVault, makeGrammarFixture } from '../tests/fixture.js';
import { loadGrammarPoints } from './grammar/load.js';
import { createApp } from './app.js';
import { indexGrammarPoints } from './grammar/indexGrammar.js';

let vault: string;
let db: DatabaseSync;
let grammarDir: string;

beforeAll(() => {
  vault = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-search-'));
  makeFixtureVault(vault);
  db = openDb(':memory:');
  indexVault(db, vault);

  grammarDir = fs.mkdtempSync(path.join(os.tmpdir(), 'search-grammar-'));
  makeGrammarFixture(grammarDir);
  indexGrammarPoints(db, loadGrammarPoints(grammarDir));
});

afterAll(() => {
  db.close();
  fs.rmSync(vault, { recursive: true, force: true });
  fs.rmSync(grammarDir, { recursive: true, force: true });
});

describe('search', () => {
  test('kanji query finds the word', () => {
    const r = search(db, '還付');
    expect(r[0].term).toBe('還付');
    expect(r[0].occurrenceCount).toBe(2);
  });

  test('kana query matches via reading', () => {
    const r = search(db, 'かんぷ');
    expect(r[0].term).toBe('還付');
  });

  test('katakana query is folded to hiragana', () => {
    const r = search(db, 'カンプ');
    expect(r[0].term).toBe('還付');
  });

  test('English query matches gloss', () => {
    const r = search(db, 'refund');
    expect(r[0].term).toBe('還付');
  });

  test('exact match outranks substring match', () => {
    // 還付 (exact) must beat 税金の還付 (contains) for query 還付
    const r = search(db, '還付');
    expect(r[0].term).toBe('還付');
    const idx = r.findIndex((x) => x.term === '税金の還付');
    expect(idx).toBeGreaterThan(0);
  });

  test('kind filter restricts results', () => {
    const r = search(db, '倍', 'grammar');
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => x.kind === 'grammar')).toBe(true);
    expect(search(db, '倍', 'sentence')).toHaveLength(0);
  });

  test('results grouped: two 還付 lesson entries collapse into one word', () => {
    const r = search(db, '還付');
    expect(r.filter((x) => x.term === '還付')).toHaveLength(1);
  });

  test('sentences are searchable', () => {
    const r = search(db, 'もらいました');
    expect(r.some((x) => x.kind === 'sentence')).toBe(true);
  });

  test('empty and whitespace queries return nothing', () => {
    expect(search(db, '')).toHaveLength(0);
    expect(search(db, '   ')).toHaveLength(0);
  });

  test('LIKE wildcards in the query are escaped', () => {
    expect(search(db, '%')).toHaveLength(0);
  });
});

describe('grammar-point search', () => {
  test('Japanese query finds a reference point', () => {
    const hits = search(db, 'てしまう', 'all');
    const gp = hits.find((r) => r.kind === 'grammar-point');
    expect(gp).toBeDefined();
    expect(gp!.slug).toBe('te-shimau');
    expect(gp!.term).toBe('〜てしまう・〜ちゃう');
    expect(gp!.sources).toEqual([{ sourceType: 'reference', sourceRef: 'Custom' }]);
  });

  test('romaji slug query finds a reference point', () => {
    const hits = search(db, 'shimau', 'all');
    expect(hits.some((r) => r.kind === 'grammar-point' && r.slug === 'te-shimau')).toBe(true);
  });

  test('English description query finds a reference point', () => {
    const hits = search(db, 'completely finished', 'all');
    expect(hits.some((r) => r.slug === 'te-shimau')).toBe(true);
  });

  test('kind=vocab excludes reference points, kind=grammar includes them', () => {
    expect(search(db, 'てしまう', 'vocab').some((r) => r.kind === 'grammar-point')).toBe(false);
    expect(search(db, 'てしまう', 'grammar').some((r) => r.kind === 'grammar-point')).toBe(true);
  });
});

// Ranking rules for English queries. Own vault so the browse-order tests above
// keep their exact counts. `now` is pinned so no row earns the recency bonus.
describe('English ranking', () => {
  const RANK_LESSON = `## 2025-07-01

> [!example]+ Vocabulary
> -   母（はは）- mom
> -   お母さん（おかあさん）- mother; mom (polite)
> -   母に電話する（ははにでんわする）- call my mom on the weekend
> -   瞬間（しゅんかん）- moment
> -   体温計（たいおんけい）- thermometer
> -   間（あいだ）- between
> -   父（ちち）- father
> -   パパ - dad
> -   母親（ははおや）- (my) mother n. ◎
> -   母語（ぼご）- mother tongue
> -   ありがとう - Thank you. exp. ◎

> [!quote]+ Example Sentences
> -   母は強い - my mom is strong

## 2025-07-02

> [!example]+ Vocabulary
> -   間（ま）- a moment; an interval
`;
  let rankVault: string;
  let rdb: DatabaseSync;
  const NOW = new Date('2026-01-01');
  const terms = (q: string, kind = 'all') => search(rdb, q, kind, NOW).map((r) => r.term);
  const rank = (list: string[], term: string) => {
    const i = list.indexOf(term);
    expect(i, `${term} missing from ${JSON.stringify(list)}`).toBeGreaterThanOrEqual(0);
    return i;
  };

  beforeAll(() => {
    rankVault = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-rank-'));
    fs.mkdirSync(path.join(rankVault, 'lessons/2025'), { recursive: true });
    fs.writeFileSync(path.join(rankVault, 'lessons/2025/2025-07.md'), RANK_LESSON);
    rdb = openDb(':memory:');
    indexVault(rdb, rankVault);
  });
  afterAll(() => {
    rdb.close();
    fs.rmSync(rankVault, { recursive: true, force: true });
  });

  test('exact gloss, then whole word, then word prefix, then substring', () => {
    const list = terms('mom');
    expect(list[0]).toBe('母'); // gloss is exactly "mom"
    expect(rank(list, 'お母さん')).toBeLessThan(rank(list, '瞬間')); // whole word beats "moment"
    expect(rank(list, '瞬間')).toBeLessThan(rank(list, '体温計')); // prefix beats "ther-mom-eter"
  });

  test('a sentence ranks below a word with the same match quality, but above weaker matches', () => {
    const list = terms('mom');
    expect(rank(list, 'お母さん')).toBeLessThan(rank(list, '母は強い'));
    expect(rank(list, '母は強い')).toBeLessThan(rank(list, '瞬間'));
  });

  test('a short gloss beats a long one at equal match quality', () => {
    const list = terms('mom');
    expect(rank(list, 'お母さん')).toBeLessThan(rank(list, '母に電話する'));
  });

  test('sentences stay searchable on the All and Sentences tabs', () => {
    expect(terms('mom')).toContain('母は強い');
    expect(terms('mom', 'sentence')).toEqual(['母は強い']);
    expect(terms('mom', 'vocab')).not.toContain('母は強い');
  });

  test('a multi-word query matches as a phrase at word boundaries', () => {
    // Only the two glosses containing the phrase "my mom" qualify; the word
    // outranks the sentence. 母 (gloss "mom") is correctly absent.
    expect(terms('my mom')).toEqual(['母に電話する', '母は強い']);
  });

  test('the row shows the gloss that matched, not the canonical one', () => {
    const r = search(rdb, 'moment', 'all', NOW);
    expect(r[0].term).toBe('瞬間'); // exact
    const ma = r.find((x) => x.term === '間')!;
    expect(ma.gloss).toBe('a moment; an interval'); // not "between"
  });

  test('family-word synonyms find the headword, ranked just under the literal word', () => {
    expect(terms('dad').slice(0, 2)).toEqual(['パパ', '父']); // literal "dad" beats synonym "father"
    expect(terms('father').slice(0, 2)).toEqual(['父', 'パパ']); // and symmetrically
    const r = search(rdb, 'dad', 'all', NOW).find((x) => x.term === '父')!;
    expect(r.gloss).toBe('father'); // the row shows the gloss that matched
  });

  test('textbook annotations do not count against exactness or brevity', () => {
    // "(my) mother n. ◎" is an exact "mother" once annotations are stripped.
    expect(terms('mother')[0]).toBe('母親');
    expect(rank(terms('mother'), '母親')).toBeLessThan(rank(terms('mother'), '母語'));
    // via the synonym table, the same card surfaces for "mom" just under the literal hit
    expect(terms('mom').slice(0, 2)).toEqual(['母', '母親']);
  });

  test('only known part-of-speech tags are stripped, not real words with a period', () => {
    const r = search(rdb, 'thank you', 'all', NOW);
    expect(r[0].term).toBe('ありがとう');
    expect(r[0].score).toBeGreaterThanOrEqual(900); // exact once "exp. ◎" is stripped, "you." kept
  });

  test('synonyms never expand multi-word queries or non-family words', () => {
    expect(terms('my dad')).toEqual([]);
    expect(terms('between')).toEqual(['間']);
  });

  test('a Japanese query is unaffected by the English rules', () => {
    const list = terms('はは');
    expect(list[0]).toBe('母');
  });
});

describe('chapter order inside a textbook', () => {
  let v: string;
  let d: DatabaseSync;
  let browseTerms: (qs: string) => Promise<string[]>;
  const write = (rel: string, fm: string, word: string) => {
    const f = path.join(v, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, `---\n${fm}\n---\n\n## S\n\n> [!example]+ Vocabulary\n> -   ${word}\n`);
  };
  beforeAll(() => {
    v = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-chapter-'));
    write('Vocabulary/Genki/Genki-L03.md', 'textbook: Genki 3rd Edition\nchapter: L3', '両方（りょうほう） - both');
    write('Vocabulary/Genki/Genki-L01.md', 'textbook: Genki 3rd Edition\nchapter: L1', '先（さき） - ahead');
    write('Vocabulary/Genki/Genki-G.md', 'textbook: Genki 3rd Edition\nchapter: G', '挨拶（あいさつ） - greeting');
    write('Vocabulary/Quartet-1/Quartet-L01.md', 'textbook: QUARTET I\nchapter: L1', '両方（りょうほう） - both');
    write('Vocabulary/Quartet-2/Quartet-L01.md', 'textbook: QUARTET II\nchapter: L1', '次（つぎ） - next');
    d = openDb(':memory:');
    indexVault(d, v);
    const a = createApp(d);
    browseTerms = async (qs) =>
      ((await (await a.request('/api/browse?' + qs)).json()) as { results: { term: string }[] }).results.map((r) => r.term);
  });
  afterAll(() => {
    d.close();
    fs.rmSync(v, { recursive: true, force: true });
  });

  test('orders by the textbook own chapters, Greetings first', async () => {
    expect(await browseTerms('kind=vocab&sort=chapter&textbook=Genki')).toEqual(['挨拶', '先', '両方']);
    expect(await browseTerms('kind=vocab&sort=chapter&textbook=' + encodeURIComponent('Quartet I'))).toEqual(['両方']);
  });
  test('a textbook whose name extends another is not a member of it', async () => {
    expect(await browseTerms('kind=vocab&textbook=' + encodeURIComponent('Quartet II'))).toEqual(['次']);
    expect([...textbookWords(d, 'Quartet I').keys()]).toEqual(['両方']);
  });
  test('LIKE wildcards in the name are literal', () => {
    expect(textbookWords(d, 'Quartet _').size).toBe(0);
    expect(textbookWords(d, '%').size).toBe(0);
  });
  test('search is limited to the textbook', () => {
    expect(search(d, 'next', 'all', new Date(), 'Quartet I')).toEqual([]);
    expect(search(d, 'next', 'all', new Date(), 'Quartet II').map((r) => r.term)).toEqual(['次']);
  });
});

describe('textbook browse over a larger list', () => {
  let v: string;
  let d: DatabaseSync;
  let a: ReturnType<typeof createApp>;
  const N = 300;
  const name = (i: number) => String.fromCodePoint(0x4e00 + i);
  const kana = (i: number) => String.fromCodePoint(0x3041 + Math.floor(i / 80)) + String.fromCodePoint(0x3041 + (i % 80));
  beforeAll(() => {
    v = fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-big-'));
    const w = (rel: string, fm: string, n: number, off: number, tag: string) => {
      const f = path.join(v, rel);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      const lines = Array.from({ length: n }, (_, i) => `> -   ${name(off + i)}（${tag}${kana(off + i)}） - word ${off + i}`);
      fs.writeFileSync(f, `---\n${fm}\n---\n\n## S\n\n> [!example]+ Vocabulary\n${lines.join('\n')}\n`);
    };
    w('Vocabulary/Genki/Genki-L02.md', 'textbook: Genki 3rd Edition\nchapter: L2', N, 0, '');
    fs.mkdirSync(path.join(v, 'Lessons'), { recursive: true });
    fs.writeFileSync(
      path.join(v, 'Lessons/2026-01-01.md'),
      `---\ntags: [lesson]\n---\n\n## S\n\n> [!example]+ Vocabulary\n` +
        Array.from({ length: N }, (_, i) => `> -   ${name(1000 + i)}（${kana(1000 + i)}） - other ${i}`).join('\n') + '\n',
    );
    d = openDb(':memory:');
    indexVault(d, v);
    a = createApp(d);
  });
  afterAll(() => {
    d.close();
    fs.rmSync(v, { recursive: true, force: true });
  });
  const page = async (qs: string) =>
    (await (await a.request('/api/browse?' + qs)).json()) as { total: number; results: { term: string }[] };

  test('total, first page and second page are right', async () => {
    const p0 = await page('kind=vocab&sort=chapter&textbook=Genki');
    const p1 = await page('kind=vocab&sort=chapter&textbook=Genki&page=1');
    const p3 = await page('kind=vocab&sort=chapter&textbook=Genki&page=3');
    expect(p0.total).toBe(N);
    expect(p0.results).toHaveLength(100);
    expect(p1.results).toHaveLength(100);
    expect(p3.results).toHaveLength(0);
    const expected = Array.from({ length: N }, (_, i) => name(i));
    expect([...p0.results, ...p1.results].map((r) => r.term)).toEqual(expected.slice(0, 200));
    expect((await page('kind=vocab&sort=chapter&textbook=Genki&page=2')).results.map((r) => r.term)).toEqual(expected.slice(200));
  });
});

/** Genki, Quartet and two Minna no Nihongo chapters that share words. */
function makeMinnaVault(dir: string): void {
  const chapter = (rel: string, textbook: string, ch: string, lines: string[]) => {
    const file = path.join(dir, 'vocabulary', rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      `---\ntextbook: ${textbook}\nchapter: ${ch}\n---\n\n> [!example]+ Vocabulary\n` + lines.map((l) => `> -   ${l}\n`).join(''),
    );
  };
  chapter('genki/genki-l08.md', 'Genki 3rd Edition', 'L8', ['雨（あめ） - rain', '食べる（たべる） - to eat']);
  chapter('minna/minna-l06.md', 'Minna no Nihongo', 'L6', ['食べる（たべる） - eat', 'ナイフ - knife']);
  chapter('minna/minna-l31.md', 'Minna no Nihongo', 'L31', ['続ける（つづける） - continue']);
  chapter('quartet-1/quartet-l05.md', 'QUARTET I', 'L5', ['流れる（ながれる） - to flow', '続ける（つづける） - to continue']);
}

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

  test('textbookWords: each book has its own members and lesson numbers', () => {
    expect(textbookWords(d, 'Minna no Nihongo')).toEqual(new Map([['食べる', 6], ['ないふ', 6], ['続ける', 31]]));
    expect(textbookWords(d, 'Quartet I')).toEqual(new Map([['流れる', 5], ['続ける', 5]]));
  });
});
