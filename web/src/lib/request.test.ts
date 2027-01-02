import { expect, test } from 'vitest';
import type { Location } from './nav';
import { filterPoints, jishoUrl, listRequest, obsidianUrl } from './request';

const loc = (p: Partial<Location>): Location => ({ section: 'all', query: '', sort: 'recent', level: 'all', category: null, open: null, ...p });
test('browse and search map to the server kinds', () => {
  expect(listRequest(loc({}))).toEqual({ type: 'words', kind: 'all', sort: 'recent', textbook: null });
  expect(listRequest(loc({ section: 'tb:Quartet I', sort: 'chapter' }))).toEqual({ type: 'words', kind: 'vocab', sort: 'chapter', textbook: 'Quartet I' });
  expect(listRequest(loc({ section: 'sentence' }))).toEqual({ type: 'sentences' });
  expect(listRequest(loc({ section: 'sentence', query: ' mom ' }))).toEqual({ type: 'search', q: 'mom', kind: 'sentence', textbook: null });
  expect(listRequest(loc({ section: 'tb:Genki', query: 'rain' }))).toEqual({ type: 'search', q: 'rain', kind: 'vocab', textbook: 'Genki' });
  expect(listRequest(loc({ section: 'guide', query: 'te', level: 'N5' }))).toEqual({ type: 'guide', q: 'te', level: 'N5', category: null });
});
test('the review section lists the waiting words; a query there searches the vocabulary', () => {
  expect(listRequest(loc({ section: 'review' }))).toEqual({ type: 'review' });
  expect(listRequest(loc({ section: 'review', query: ' rain ' }))).toEqual({ type: 'search', q: 'rain', kind: 'vocab', textbook: null });
});
test('filterPoints: level, lessons, category and query over title + description, case-insensitive', () => {
  const pts = [
    { slug: 'a', title: 'て Form', description: 'Links actions', categories: ['Verb Form'], source: 'tofugu', jlptLevel: 'N5' },
    { slug: 'b', title: '〜させる', description: 'Causative', categories: ['Verb'], source: 'lessons', jlptLevel: null },
  ];
  const f = (p: object) => filterPoints(pts, { type: 'guide', q: '', level: 'all', category: null, ...p }).map((x) => x.slug);
  expect(f({ level: 'N5' })).toEqual(['a']); expect(f({ level: 'lessons' })).toEqual(['b']);
  expect(f({ category: 'Verb' })).toEqual(['b']); expect(f({ q: 'CAUSATIVE' })).toEqual(['b']); expect(f({})).toEqual(['a', 'b']);
});
test('external URLs are encoded (Review Focus 2)', () => {
  expect(jishoUrl('食べる・食べさせる')).toBe('https://jisho.org/search/' + encodeURIComponent('食べる・食べさせる'));
  expect(jishoUrl('match/game?')).toBe('https://jisho.org/search/match%2Fgame%3F');
  expect(obsidianUrl('/Users/x/My Vault/', 'Lessons/2026/2026-12.md'))
    .toBe('obsidian://open?path=' + encodeURIComponent('/Users/x/My Vault/Lessons/2026/2026-12.md'));
});
test('the songs section is one local list, narrowed by the query', () => {
  expect(listRequest(loc({ section: 'songs' }))).toEqual({ type: 'songs', q: '' });
  expect(listRequest(loc({ section: 'songs', query: ' 雨 ' }))).toEqual({ type: 'songs', q: '雨' });
});
