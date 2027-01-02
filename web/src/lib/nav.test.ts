import { expect, test } from 'vitest';
import { allowedSorts, canBack, canForward, current, defaultSort, initialNav, navReducer, type NavAction } from './nav';
import { openKey, type OpenItem } from './viewModel';

const W = (t: string): OpenItem => ({ type: 'word', word: { normTerm: t, term: t, reading: null, gloss: null, kind: 'vocab', sources: [], lessonCount: 0 } });
const run = (...actions: NavAction[]) => actions.reduce(navReducer, initialNav);

test('select and section push; move, query, sort, level, category and auto replace', () => {
  expect(run({ type: 'select', open: W('a') }).stack).toHaveLength(2);
  expect(run({ type: 'section', section: 'vocab' }).stack).toHaveLength(2);
  for (const a of [{ type: 'move', open: W('a') }, { type: 'query', query: 'x' }, { type: 'sort', sort: 'reading' },
    { type: 'level', level: 'N5' }, { type: 'category', category: 'Verb Form' }, { type: 'auto', open: W('a') }] as NavAction[])
    expect(run(a).stack).toHaveLength(1);
});
test('a changed query, sort, level or category clears the open item; section keeps the query', () => {
  for (const a of [{ type: 'query', query: 'mom' }, { type: 'sort', sort: 'reading' },
    { type: 'level', level: 'N5' }, { type: 'category', category: 'Verb Form' }] as NavAction[])
    expect(current(run({ type: 'select', open: W('a') }, a)).open, a.type).toBeNull();
  const s = current(run({ type: 'query', query: 'mom' }, { type: 'section', section: 'sentence' }));
  expect(s).toMatchObject({ section: 'sentence', query: 'mom', open: null });
});
test('sort, level or category set to its current value changes nothing (final review I2)', () => {
  const s = run({ type: 'section', section: 'guide' }, { type: 'level', level: 'N5' }, { type: 'category', category: 'Verb Form' },
    { type: 'select', open: W('a') });
  expect(navReducer(s, { type: 'sort', sort: current(s).sort })).toBe(s);
  expect(navReducer(s, { type: 'level', level: 'N5' })).toBe(s);
  expect(navReducer(s, { type: 'category', category: 'Verb Form' })).toBe(s);
  const none = run({ type: 'select', open: W('a') });
  expect(navReducer(none, { type: 'category', category: null })).toBe(none);
});
test('a query whose trimmed text is unchanged keeps the open item but stores what was typed (final review I2)', () => {
  const s = run({ type: 'query', query: 'mom' }, { type: 'select', open: W('a') });
  for (const q of ['mom ', ' mom', 'mom  ']) {
    const t = current(navReducer(s, { type: 'query', query: q }));
    expect(t.query).toBe(q); expect(openKey(t.open!)).toBe('w:a');
  }
  expect(current(navReducer(s, { type: 'query', query: 'mom d' })).open).toBeNull();
  expect(current(navReducer(s, { type: 'query', query: '' })).open).toBeNull();
});
test('auto never overrides an item that is already open', () =>
  expect(openKey(current(run({ type: 'select', open: W('a') }, { type: 'auto', open: W('b') })).open!)).toBe('w:a'));
test('link pushes and keeps section and query', () => {
  const s = run({ type: 'section', section: 'guide' }, { type: 'query', query: 'te' }, { type: 'link', open: W('a') });
  expect(current(s)).toMatchObject({ section: 'guide', query: 'te' }); expect(s.stack).toHaveLength(3);
});
test('back and forward stop at the ends; a push drops forward entries', () => {
  let s = run({ type: 'select', open: W('a') }, { type: 'select', open: W('b') }, { type: 'back' }, { type: 'back' }, { type: 'back' });
  expect(s.index).toBe(0); expect(canBack(s)).toBe(false); expect(canForward(s)).toBe(true);
  s = navReducer(s, { type: 'select', open: W('c') });
  expect(s.stack).toHaveLength(2); expect(canForward(s)).toBe(false);
});
test('selecting the item already open, or the current section, changes nothing', () => {
  const s = run({ type: 'select', open: W('a') });
  expect(navReducer(s, { type: 'select', open: W('a') })).toBe(s);
  expect(navReducer(initialNav, { type: 'section', section: 'all' })).toBe(initialNav);
});
test('sorts per section', () => {
  expect(allowedSorts('all')).toEqual(['recent', 'reading', 'frequency']);
  expect(allowedSorts('vocab')).toEqual(['recent', 'reading', 'frequency', 'chapter']);
  expect(allowedSorts('tb:Genki')).toEqual(['chapter', 'reading', 'recent', 'frequency']);
  expect(allowedSorts('sentence')).toEqual([]); expect(allowedSorts('guide')).toEqual([]);
  expect(defaultSort('tb:Genki')).toBe('chapter'); expect(defaultSort('vocab')).toBe('recent');
});
test('entering a section resets a sort it does not allow', () => {
  expect(current(run({ type: 'section', section: 'tb:Genki' })).sort).toBe('chapter');
  expect(current(run({ type: 'section', section: 'tb:Genki' }, { type: 'section', section: 'grammar' })).sort).toBe('recent');
});
test('history is capped at 200 locations', () => {
  let s = initialNav; for (let i = 0; i < 250; i++) s = navReducer(s, { type: 'select', open: W('w' + i) });
  expect(s.stack).toHaveLength(200); expect(s.index).toBe(199);
});
test('two anchors on one page are different items; the same anchor is the same item', () => {
  const at = (row: number): OpenItem => ({ type: 'grammar-point', slug: 'note-counters', anchor: { table: 0, row, col: null } });
  const s = run({ type: 'select', open: at(1) });
  expect(current(navReducer(s, { type: 'select', open: at(2) })).open).toEqual(at(2));
  expect(navReducer(s, { type: 'select', open: at(1) })).toBe(s);
});
test('the review section has no sort, opens nothing by itself and is left with Back', () => {
  expect(allowedSorts('review')).toEqual([]);
  const s = navReducer(initialNav, { type: 'section', section: 'review' });
  expect(current(s)).toMatchObject({ section: 'review', sort: 'recent', open: null });
  expect(current(navReducer(s, { type: 'back' })).section).toBe('all');
});
test('songs: no sorts, and entering the section opens nothing by itself', () => {
  expect(allowedSorts('songs')).toEqual([]);
  const s = navReducer(initialNav, { type: 'section', section: 'songs' });
  expect(current(s)).toMatchObject({ section: 'songs', open: null });
});
