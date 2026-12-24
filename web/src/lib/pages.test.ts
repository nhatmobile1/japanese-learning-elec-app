import { expect, test } from 'vitest';
import { appendPage, type PageCursor } from './pages';

interface List extends PageCursor {
  rows: string[];
}
const list = (p: Partial<List>): List => ({ key: 'k', gen: 1, page: 0, rows: ['a'], ...p });
const merge = (more: string[]) => (l: List): List => ({ ...l, rows: l.rows.concat(more) });

test('same key, same first-page fetch, next page → appended and page advanced', () => {
  const out = appendPage(list({}), { key: 'k', gen: 1, page: 1 }, merge(['b']));
  expect(out).toEqual(list({ page: 1, rows: ['a', 'b'] }));
});

test('same key but the list was replaced by a fresh page 0 → dropped', () => {
  // Page 3 was requested from the old 300-row list (gen 1); a refetch replaced it (gen 2, page 0).
  const fresh = list({ gen: 2, page: 0 });
  expect(appendPage(fresh, { key: 'k', gen: 1, page: 3 }, merge(['x']))).toBe(fresh);
});

test('the same page delivered twice is appended once', () => {
  const once = appendPage(list({}), { key: 'k', gen: 1, page: 1 }, merge(['b']));
  const twice = appendPage(once, { key: 'k', gen: 1, page: 1 }, merge(['b']));
  expect(twice).toBe(once);
  expect(twice?.rows).toEqual(['a', 'b']);
});

test('a page that skips ahead is dropped (no gap)', () => {
  const l = list({});
  expect(appendPage(l, { key: 'k', gen: 1, page: 2 }, merge(['c']))).toBe(l);
});

test('different key → dropped', () => {
  const other = list({ key: 'other' });
  expect(appendPage(other, { key: 'k', gen: 1, page: 1 }, merge(['b']))).toBe(other);
});

test('no list → stays null', () => {
  expect(appendPage<List>(null, { key: 'k', gen: 1, page: 1 }, merge(['b']))).toBeNull();
});
