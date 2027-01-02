import { describe, expect, test } from 'vitest';
import type { Entry, GrammarPointSummary, SearchResultWord, SongSummary, WordResponse } from '../types';
import {
  defaultOpen, distinctTextbook, foldLessons, grammarRow, groupByChapter, groupByMonth, groupSearch, itemLinks,
  markRuby, notePlaces, occurrenceRef, openKey, sentenceRow, songLines, songRow, sourceFile, wordRef, wordRow,
} from './viewModel';
import { parseFurigana } from './furigana';

function word(p: Partial<SearchResultWord> = {}): SearchResultWord {
  return { normTerm: 'x', term: 'x', reading: null, gloss: null, kind: 'vocab', occurrenceCount: 1, lessonCount: 0, sources: [], score: 1, ...p };
}
function entry(p: Partial<Entry> = {}): Entry {
  return { id: 1, term: null, reading: null, gloss: null, raw: '', kind: 'sentence', source_type: 'lesson', source_ref: '2026-12-14', section: null, file: 'f.md', line: 1, norm_term: null, ...p };
}

test('wordRef keeps the fields a word page opens from and drops the rest', () => {
  const sources = [{ sourceType: 'lesson', sourceRef: '2026-12-14' }];
  expect(wordRef(word({ term: '母', normTerm: '母', reading: 'はは', gloss: 'mother', lessonCount: 2, sources }))).toStrictEqual({
    normTerm: '母', term: '母', reading: 'はは', gloss: 'mother', kind: 'vocab', sources, lessonCount: 2,
  });
});

test('wordRow: cleaned gloss, first tag with +N, lessons meta', () => {
  const r = wordRow(word({ term: '母', normTerm: '母', reading: 'はは', gloss: '(my) mother n. ◎', lessonCount: 3,
    sources: [{ sourceType: 'genki', sourceRef: 'Genki L07' }, { sourceType: 'genki', sourceRef: 'Genki L7' }, { sourceType: 'quartet', sourceRef: 'Quartet I L4' }] }));
  expect(r).toMatchObject({ gloss: '(my) mother', tag: 'Genki 7 +1', meta: '3 lessons', long: false });
});
test('wordRow: a single lesson shows its month; reading equal to term is dropped; >9 chars is long', () => {
  expect(wordRow(word({ lessonCount: 1, sources: [{ sourceType: 'lesson', sourceRef: '2024-05-06' }] })).meta).toBe('May 2024');
  expect(wordRow(word({ term: 'そう', reading: 'そう' })).reading).toBeNull();
  expect(wordRow(word({ term: '困ったときはお母さんに行きます' })).long).toBe(true);
});
test('wordRow: a term carrying its own reading shows the bare term and the reading, like the detail header (M6)', () => {
  expect(wordRow(word({ term: '上手（じょうず）', normTerm: '上手' }))).toMatchObject({ term: '上手', reading: 'じょうず', long: false });
  expect(wordRow(word({ term: '勉強（べんきょう（する））' }))).toMatchObject({ term: '勉強（べんきょう（する））', reading: null });
});
test('itemLinks looks up the bare term', () =>
  expect(itemLinks({ type: 'word', word: { normTerm: '上手', term: '上手（じょうず）', reading: null, gloss: null, kind: 'vocab', sources: [], lessonCount: 0 } }, null, null).jisho)
    .toBe('https://jisho.org/search/' + encodeURIComponent('上手')));
test('wordRow for a grammar-point result opens the guide article', () =>
  expect(wordRow(word({ kind: 'grammar-point', slug: 'te-form', term: 'て Form' })).open).toEqual({ type: 'grammar-point', slug: 'te-form' }));
test('grammarRow', () =>
  expect(grammarRow({ slug: 'te-form', title: 'て Form', description: 'Links actions', categories: ['Verb Form'], source: 'lessons', jlptLevel: 'N5' }))
    .toMatchObject({ key: 'g:te-form', open: { type: 'grammar-point', slug: 'te-form' }, term: 'て Form', gloss: 'Links actions', level: 'N5', lesson: true }));
test('sentenceRow falls back to the raw line when term and gloss are missing', () =>
  expect(sentenceRow(entry({ id: 9, term: null, gloss: null, raw: '母（はは）は強（つよ）い - my mom is strong', source_ref: '2026-12-14', norm_term: '母は強い' })))
    .toMatchObject({ key: 'e9', term: '母（はは）は強（つよ）い', gloss: 'my mom is strong', meta: 'Dec 14, 2026', open: { type: 'word', word: { normTerm: '母は強い' } } }));
test('groupSearch orders Words, Grammar guide, Sentences and omits empty groups', () => {
  const g = groupSearch([word({ kind: 'sentence', term: 'S' }), word({ kind: 'vocab', term: 'V' }), word({ kind: 'grammar', term: 'G' })]);
  expect(g.map((x) => [x.title, x.rows.map((r) => r.term)])).toEqual([['Words', ['V', 'G']], ['Sentences', ['S']]]);
});
test('groupByChapter inside a textbook uses that textbook’s lowest chapter', () => {
  const both = word({ term: 'X', sources: [{ sourceType: 'quartet', sourceRef: 'Quartet I L1' }, { sourceType: 'genki', sourceRef: 'Genki L03' }] });
  const greet = word({ term: 'Y', sources: [{ sourceType: 'genki', sourceRef: 'Genki G' }] });
  expect(groupByChapter([greet, both], 'Genki').map((g) => g.title)).toEqual(['Greetings', 'Lesson 3']);
  expect(groupByChapter([both], 'Quartet I').map((g) => g.title)).toEqual(['Lesson 1']);
});
test('groupByChapter without a textbook groups consecutive rows by first tag', () =>
  expect(groupByChapter([word({ sources: [{ sourceType: 'genki', sourceRef: 'Genki L1' }] }), word({ sources: [] })], null).map((g) => g.title))
    .toEqual(['Genki 1', 'Not in a textbook']));
test('a Minna no Nihongo word is grouped by lesson in its textbook list', () =>
  expect(groupByChapter([word({ sources: [{ sourceType: 'minna', sourceRef: 'Minna no Nihongo L31' }] })], 'Minna no Nihongo').map((g) => g.title)).toEqual(['Lesson 31']));
test('groupByMonth', () =>
  expect(groupByMonth([entry({ source_ref: '2026-12-14' }), entry({ source_ref: '2026-12-01' }), entry({ source_ref: '2026-11-30' })]).map((g) => [g.title, g.rows.length]))
    .toEqual([['December 2026', 2], ['November 2026', 1]]));
test('sentence rows are keyed by entry id', () =>
  expect(groupByMonth([entry({ id: 7, source_ref: '2026-12-14', norm_term: 'same' }), entry({ id: 8, source_ref: '2026-12-14', norm_term: 'same' })])[0].rows.map((r) => r.key))
    .toEqual(['e7', 'e8']));
test('occurrenceRef: lesson dates format, textbook refs become tags (Review Focus 1)', () => {
  expect(occurrenceRef({ source_type: 'lesson', source_ref: '2026-12-14', section: null })).toEqual({ kind: 'date', text: 'Dec 14, 2026' });
  expect(occurrenceRef({ source_type: 'quartet', source_ref: 'Quartet I L4', section: '読み 1 (読1)' })).toEqual({ kind: 'tag', text: 'Quartet I 4', section: '読み 1' });
  expect(occurrenceRef({ source_type: 'lesson', source_ref: 'not-a-date', section: null })).toEqual({ kind: 'tag', text: 'not-a-date', section: null });
});
test('foldLessons collapses more than two plain lines into dates', () => {
  const plain = (d: string) => entry({ raw: '上司（じょうし）- boss', source_ref: d, children: [], parent: null });
  const rich = entry({ raw: '上司（じょうし）- boss', source_ref: '2025-01-01', children: [entry({})], parent: null });
  expect(foldLessons('上司', [plain('2026-12-14'), plain('2026-10-26'), plain('2026-01-29'), rich]))
    .toEqual({ folded: true, dates: ['2026-12-14', '2026-10-26', '2026-01-29'], notes: [rich] });
  expect(foldLessons('上司', [plain('2026-12-14'), plain('2026-10-26')]).folded).toBe(false);
});
test('distinctTextbook keeps the first occurrence per label', () =>
  expect(distinctTextbook([entry({ id: 1, source_type: 'genki', source_ref: 'Genki L07' }), entry({ id: 2, source_type: 'genki', source_ref: 'Genki L7' })]).map((e) => e.id)).toEqual([1]));
test('sourceFile prefers the most recent lesson, then a textbook file', () => {
  const tb = entry({ source_type: 'genki', source_ref: 'Genki L7', file: 'Vocabulary/Genki/Genki-L07.md' });
  expect(sourceFile([tb, entry({ source_type: 'lesson', source_ref: '2024-05-06', file: 'a.md' }), entry({ source_type: 'lesson', source_ref: '2026-12-14', file: 'b.md' })])).toBe('b.md');
  expect(sourceFile([tb])).toBe('Vocabulary/Genki/Genki-L07.md');
  expect(sourceFile([])).toBeNull();
});

test('distinctTextbook keeps only textbook occurrences', () =>
  expect(distinctTextbook([
    entry({ id: 1, source_type: 'lesson', source_ref: '2026-12-14' }),
    entry({ id: 2, source_type: 'grammar-note', source_ref: 'transitive-intransitive-verbs' }),
    entry({ id: 3, source_type: 'quartet', source_ref: 'Quartet I L4' }),
    entry({ id: 4, source_type: 'genki', source_ref: 'Genki L07' }),
    entry({ id: 5, source_type: 'minna', source_ref: 'Minna no Nihongo L6' }),
  ]).map((e) => e.id)).toEqual([3, 4, 5]));

test('distinctTextbook shows a second line of one lesson when its meaning differs', () =>
  expect(distinctTextbook([
    entry({ id: 1, source_type: 'minna', source_ref: 'Minna no Nihongo L11', gloss: 'have [a child]' }),
    entry({ id: 2, source_type: 'minna', source_ref: 'Minna no Nihongo L11', gloss: 'stay, be [in Japan]' }),
    entry({ id: 3, source_type: 'minna', source_ref: 'Minna no Nihongo L11', gloss: 'have [a child]' }),
  ]).map((e) => e.id)).toEqual([1, 2]));

test('distinctTextbook still folds two lines of one label whose meaning is the same once cleaned', () =>
  expect(distinctTextbook([
    entry({ id: 1, source_type: 'genki', source_ref: 'Genki L07', gloss: 'rain *n.*' }),
    entry({ id: 2, source_type: 'genki', source_ref: 'Genki L7', gloss: '◎ rain *n.*' }),
  ]).map((e) => e.id)).toEqual([1]));

const textbookLine = (id: number, source_ref: string, gloss: string | null = null) =>
  entry({ id, source_type: source_ref.startsWith('Genki') ? 'genki' : 'minna', source_ref, gloss });

test.each([
  ['lessons by number, not as text', ['Minna no Nihongo L9', 'Minna no Nihongo L42', 'Minna no Nihongo L10'], [1, 3, 2]],
  ['within Genki too', ['Genki L8', 'Genki L4'], [2, 1]],
  ['textbooks stay as first met', ['Genki L8', 'Minna no Nihongo L42', 'Minna no Nihongo L9'], [1, 3, 2]],
  ['Greetings before the numbered chapters', ['Genki L1', 'Genki G'], [2, 1]],
])('distinctTextbook orders %s', (_, refs, ids) =>
  expect(distinctTextbook(refs.map((ref, i) => textbookLine(i + 1, ref))).map((e) => e.id)).toEqual(ids));

test('distinctTextbook keeps the lines of one chapter in the order they came in', () =>
  expect(distinctTextbook([
    textbookLine(1, 'Minna no Nihongo L11', 'have [a child]'),
    textbookLine(2, 'Minna no Nihongo L11', 'stay, be [in Japan]'),
    textbookLine(3, 'Minna no Nihongo L10', 'be, exist'),
  ]).map((e) => e.id)).toEqual([3, 1, 2]));

describe('markRuby', () => {
  test('a hit inside one plain segment splits it', () =>
    expect(markRuby([{ base: '同僚と上司も' }], '上司')).toEqual([
      { hit: false, segs: [{ base: '同僚と' }] },
      { hit: true, segs: [{ base: '上司' }] },
      { hit: false, segs: [{ base: 'も' }] },
    ]));
  test('a hit covering a whole ruby segment keeps its ruby', () =>
    expect(markRuby(parseFurigana('上司（じょうし）と'), '上司')).toEqual([
      { hit: true, segs: [{ base: '上司', ruby: 'じょうし' }] },
      { hit: false, segs: [{ base: 'と' }] },
    ]));
  test('a hit across several ruby segments is one highlight', () =>
    expect(markRuby(parseFurigana('食べ物（たべもの）が好き'), '食べ物')).toEqual([
      { hit: true, segs: [{ base: '食', ruby: 'た' }, { base: 'べ' }, { base: '物', ruby: 'もの' }] },
      { hit: false, segs: [{ base: 'が好き' }] },
    ]));
  test('a hit spanning plain and ruby segments splits only the plain ones', () =>
    expect(markRuby([{ base: '肉を' }, { base: '食', ruby: 'た' }, { base: 'べる' }], 'を食べ')).toEqual([
      { hit: false, segs: [{ base: '肉' }] },
      { hit: true, segs: [{ base: 'を' }, { base: '食', ruby: 'た' }, { base: 'べ' }] },
      { hit: false, segs: [{ base: 'る' }] },
    ]));
  test('a hit covering part of a ruby segment marks the whole segment', () =>
    expect(markRuby([{ base: 'お母さん', ruby: 'おかあさん' }, { base: 'は' }], '母')).toEqual([
      { hit: true, segs: [{ base: 'お母さん', ruby: 'おかあさん' }] },
      { hit: false, segs: [{ base: 'は' }] },
    ]));
  test('two hits in one line', () =>
    expect(markRuby([{ base: '上司' , ruby: 'じょうし' }, { base: 'と上司' }], '上司')).toEqual([
      { hit: true, segs: [{ base: '上司', ruby: 'じょうし' }] },
      { hit: false, segs: [{ base: 'と' }] },
      { hit: true, segs: [{ base: '上司' }] },
    ]));
  test('no hit leaves the segments as they are', () =>
    expect(markRuby([{ base: '同僚' , ruby: 'どうりょう' }, { base: 'と' }], '上司')).toEqual([
      { hit: false, segs: [{ base: '同僚', ruby: 'どうりょう' }, { base: 'と' }] },
    ]));
  test('an empty mark highlights nothing', () =>
    expect(markRuby([{ base: '上司', ruby: 'じょうし' }], '')).toEqual([
      { hit: false, segs: [{ base: '上司', ruby: 'じょうし' }] },
    ]));
  test('no segments, no groups', () => expect(markRuby([], '上司')).toEqual([]));
});

describe('itemLinks (toolbar and Word menu share these conditions)', () => {
  const ref = { normTerm: 'たべもの', term: '食べ物（たべもの）', reading: null, gloss: null, kind: 'vocab', sources: [], lessonCount: 1 };
  const loaded: WordResponse = { word: null, occurrences: [entry({ source_type: 'lesson', file: 'Lessons/a.md' })], mentions: [] };
  test('an open word links to Jisho by its base text and to its note', () =>
    expect(itemLinks({ type: 'word', word: ref }, loaded, '/v')).toEqual({
      jisho: 'https://jisho.org/search/' + encodeURIComponent('食べ物'),
      note: 'obsidian://open?path=' + encodeURIComponent('/v/Lessons/a.md'),
    }));
  test('nothing open, or a grammar point open: neither link', () => {
    expect(itemLinks(null, null, '/v')).toEqual({ jisho: null, note: null });
    expect(itemLinks({ type: 'grammar-point', slug: 'te-form' }, loaded, '/v')).toEqual({ jisho: null, note: null });
  });
  test('no vault path, word not loaded yet, or no source file: no note link', () => {
    const open = { type: 'word', word: ref } as const;
    expect(itemLinks(open, loaded, null).note).toBeNull();
    expect(itemLinks(open, null, '/v').note).toBeNull();
    expect(itemLinks(open, { word: null, occurrences: [], mentions: [] }, '/v').note).toBeNull();
  });
});

describe('vault notes', () => {
  const chart = word({
    kind: 'chart-row', slug: 'note-counters', term: '匹', reading: 'ひき', gloss: 'small and medium animals',
    sources: [{ sourceType: 'reference', sourceRef: '助数詞 — Counters' }], anchor: { table: 0, row: 4, col: null },
  });
  const point: GrammarPointSummary = { slug: 'note-counters', title: '助数詞 — Counters', description: 'Counting things', categories: [], source: 'notes', jlptLevel: null };
  const vocab = word({ term: '本', normTerm: '本' });
  const sentence = word({ kind: 'sentence', term: '本を読む' });

  test('a chart row opens its page at the anchor and names the page', () => {
    const row = wordRow(chart);
    expect(row.open).toEqual({ type: 'grammar-point', slug: 'note-counters', anchor: { table: 0, row: 4, col: null } });
    expect(row).toMatchObject({ key: 'g:note-counters#0.4.x', noteTag: 'Chart', meta: '助数詞 — Counters', term: '匹', reading: 'ひき', gloss: 'small and medium animals', tag: null, level: null, lesson: false });
  });
  test('a chart gloss is shown as it is: no marks or part-of-speech tokens are cut from it', () => {
    expect(wordRow({ ...chart, gloss: 'n. ○ · adj. ◎' }).gloss).toBe('n. ○ · adj. ◎');
    expect(wordRow({ ...chart, gloss: null }).gloss).toBe('');
    expect(wordRow(word({ gloss: 'book n. ◎' })).gloss).toBe('book');
  });
  test('openKey tells anchors apart, header row and whole row included', () => {
    expect(openKey({ type: 'grammar-point', slug: 's' })).toBe('g:s');
    expect(openKey({ type: 'grammar-point', slug: 's', anchor: { table: 1, row: null, col: 2 } })).toBe('g:s#1.h.2');
    expect(openKey({ type: 'grammar-point', slug: 's', anchor: { table: 0, row: 0, col: 0 } })).toBe('g:s#0.0.0');
  });
  test('two chart hits and the page hit of one note have distinct keys', () => {
    const rows = [chart, { ...chart, anchor: { table: 0, row: 5, col: null } }, word({ kind: 'grammar-point', slug: 'note-counters' })].map(wordRow);
    expect(new Set(rows.map((r) => r.key)).size).toBe(3);
  });
  test('a note page is tagged Your notes in the guide list and in search; other rows are not', () => {
    expect(grammarRow(point)).toMatchObject({ noteTag: 'Your notes', lesson: false, level: null });
    expect(grammarRow({ ...point, slug: 'te-form', source: 'lessons' }).noteTag).toBeNull();
    const hit = wordRow(word({ kind: 'grammar-point', slug: 'note-counters', sources: [{ sourceType: 'reference', sourceRef: 'Notes' }] }));
    expect(hit).toMatchObject({ noteTag: 'Your notes', meta: null, lesson: false, level: null });
    expect(hit.open).toEqual({ type: 'grammar-point', slug: 'note-counters' });
    expect(wordRow(word({ kind: 'grammar-point', slug: 'te-form' })).noteTag).toBeNull();
    expect(wordRow(vocab).noteTag).toBeNull();
    expect(sentenceRow(entry()).noteTag).toBeNull();
  });
  test('Charts group first; the default open row is the first outside it', () => {
    const groups = groupSearch([vocab, chart, sentence]);
    expect(groups.map((g) => g.title)).toEqual(['Charts', 'Words', 'Sentences']);
    expect(defaultOpen(groups)).toEqual(groups[1].rows[0].open);
  });
  test('a chart row opens by default only when there is nothing else', () => {
    const groups = groupSearch([chart]);
    expect(defaultOpen(groups)).toEqual(groups[0].rows[0].open);
    expect(defaultOpen([])).toBeNull();
  });
});
test('notePlaces: lessons newest first, then other notes, then textbook chapters; the same place once', () => {
  const occ = (source_type: string, source_ref: string, file: string): Entry => entry({ source_type, source_ref, file });
  expect(notePlaces([
    occ('genki', 'Genki L13', 'Vocabulary/Genki/Genki-L13.md'), occ('lesson', '2026-11-03', 'Lessons/2026/2026-11.md'),
    occ('grammar-note', 'Counters', 'grammar/counters.md'), occ('lesson', '2026-12-14', 'Lessons/2026/2026-12.md'),
    occ('lesson', '2026-12-14', 'Lessons/2026/2026-12.md'),
  ])).toEqual([
    { label: 'Dec 14, 2026', file: 'Lessons/2026/2026-12.md' }, { label: 'Nov 3, 2026', file: 'Lessons/2026/2026-11.md' },
    { label: 'Counters', file: 'grammar/counters.md' }, { label: 'Genki 13', file: 'Vocabulary/Genki/Genki-L13.md' },
  ]);
  expect(notePlaces([])).toEqual([]);
});

const song = (p: Partial<SongSummary> = {}): SongSummary => ({
  slug: 'song-a', file: 'songs/a.md', title: '雨の日', titleRuby: '雨（あめ）の日（ひ）', titleReading: 'あめのひ',
  artist: 'うたう人（ひと）', lineCount: 3, wordCount: 4, ...p,
});
test('songRow: title with its reading, the artist without readings, the number of words', () => {
  expect(songRow(song())).toMatchObject({
    key: 's:song-a', open: { type: 'song', slug: 'song-a' }, term: '雨の日', reading: 'あめのひ', gloss: 'うたう人',
    meta: '4 words', tag: null, level: null, lesson: false, noteTag: null, long: false,
  });
  expect(songRow(song({ title: 'あめ', titleReading: 'あめ', artist: null, wordCount: 1 }))).toMatchObject({ reading: null, gloss: '', meta: '1 word' });
  expect(songRow(song({ wordCount: 0 })).meta).toBeNull();
});
test('an open song has its own key and neither external link', () => {
  expect(openKey({ type: 'song', slug: 'song-a' })).toBe('s:song-a');
  expect(itemLinks({ type: 'song', slug: 'song-a' }, null, '/vault')).toEqual({ jisho: null, note: null });
});

test('songLines: each line with its own song, found by file (Review Focus 4)', () => {
  const occ = [
    entry({ id: 1, source_type: 'song', source_ref: 'よる', file: 'songs/b.md', line: 9 }),
    entry({ id: 2, source_type: 'lesson' }),
    entry({ id: 3, source_type: 'song', source_ref: 'よる', file: 'songs/a.md', line: 4 }),
    entry({ id: 4, source_type: 'song', source_ref: 'あさ', file: 'songs/c.md', line: 2 }),
    entry({ id: 5, source_type: 'song', source_ref: 'よる', file: 'songs/a.md', line: 1 }),
  ];
  const songs = [{ file: 'songs/a.md', slug: 'song-a', title: 'よる' }, { file: 'songs/c.md', slug: 'song-c', title: 'あさ' }];
  expect(songLines(occ, songs).map((l) => [l.entry.id, l.slug])).toEqual([[4, 'song-c'], [5, 'song-a'], [3, 'song-a'], [1, null]]);
  expect(songLines(occ, undefined).map((l) => l.slug)).toEqual([null, null, null, null]);
  expect(songLines([entry({ source_type: 'lesson' })], songs)).toEqual([]);
});

test('a song title is a label as typed, even when it looks like a chapter (Review Focus 5)', () => {
  expect(occurrenceRef({ source_type: 'song', source_ref: 'Vitamin G', section: null })).toEqual({ kind: 'tag', text: 'Vitamin G', section: null });
  expect(occurrenceRef({ source_type: 'genki', source_ref: 'Genki G', section: null })).toMatchObject({ text: 'Genki Greetings' });
  expect(notePlaces([entry({ source_type: 'song', source_ref: 'Route L5', file: 'songs/r.md' })])).toEqual([{ label: 'Route L5', file: 'songs/r.md' }]);
});

// Passes before this task too; it pins the spec's "a word that is only in a song opens the song note".
test('the note of a word that is only in a song is the song note', () =>
  expect(sourceFile([entry({ source_type: 'song', source_ref: 'よる', file: 'songs/a.md' })])).toBe('songs/a.md'));
