import { describe, expect, it } from 'vitest';
import type { SearchResultWord } from '../search.js';
import { mergeNoteHits } from './merge.js';

const hit = (term: string, score: number, kind = 'vocab'): SearchResultWord => ({
  normTerm: null, term, reading: null, gloss: null, kind,
  occurrenceCount: 0, lessonCount: 0, sources: [], score,
});

describe('mergeNoteHits', () => {
  const base = Array.from({ length: 60 }, (_, i) => hit(`word${i}`, 500 - i));

  it('caps words and pages at 50 and adds the chart rows after the cap', () => {
    const pages = [hit('top page', 1000, 'grammar-point'), hit('low page', 1, 'grammar-point')];
    const rows = [1, 2, 3].map((i) => hit(`row${i}`, 1000, 'chart-row'));
    const merged = mergeNoteHits(base, pages, rows);
    expect(merged).toHaveLength(53);
    expect(merged[0].term).toBe('top page');
    expect(merged.some((r) => r.term === 'low page')).toBe(false);
    expect(merged.slice(-3)).toEqual(rows);
  });

  it('leaves the base results as they are when no note matches', () => {
    const few = base.slice(0, 5);
    expect(mergeNoteHits(few, [], [])).toEqual(few);
  });
});
