import { expect, test } from 'vitest';
import type { Entry, SearchResultWord } from '../types';
import {
  distinctTextbook, foldLessons, grammarRow, groupByChapter, groupByMonth, groupSearch,
  markParts, occurrenceRef, sentenceRow, sourceFile, wordRow,
} from './viewModel';

function word(p: Partial<SearchResultWord> = {}): SearchResultWord {
  return { normTerm: 'x', term: 'x', reading: null, gloss: null, kind: 'vocab', occurrenceCount: 1, lessonCount: 0, sources: [], score: 1, ...p };
}
function entry(p: Partial<Entry> = {}): Entry {
  return { id: 1, term: null, reading: null, gloss: null, raw: '', kind: 'sentence', source_type: 'lesson', source_ref: '2026-12-14', section: null, file: 'f.md', line: 1, norm_term: null, ...p };
}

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
test('markParts', () =>
  expect(markParts('同僚と上司も', '上司')).toEqual([{ text: '同僚と', hit: false }, { text: '上司', hit: true }, { text: 'も', hit: false }]));
test('sourceFile prefers the most recent lesson, then a textbook file', () => {
  const tb = entry({ source_type: 'genki', source_ref: 'Genki L7', file: 'Vocabulary/Genki/Genki-L07.md' });
  expect(sourceFile([tb, entry({ source_type: 'lesson', source_ref: '2024-05-06', file: 'a.md' }), entry({ source_type: 'lesson', source_ref: '2026-12-14', file: 'b.md' })])).toBe('b.md');
  expect(sourceFile([tb])).toBe('Vocabulary/Genki/Genki-L07.md');
  expect(sourceFile([])).toBeNull();
});
