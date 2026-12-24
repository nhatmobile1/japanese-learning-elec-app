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
test('query, sort, level and category clear the open item; section keeps the query', () => {
  expect(current(run({ type: 'select', open: W('a') }, { type: 'query', query: 'mom' })).open).toBeNull();
  const s = current(run({ type: 'query', query: 'mom' }, { type: 'section', section: 'sentence' }));
  expect(s).toMatchObject({ section: 'sentence', query: 'mom', open: null });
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
