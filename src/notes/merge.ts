import { compareResults, type SearchResultWord } from '../search.js';

/** Note pages compete for the 50 places; chart rows follow them, outside the cap and unsorted. */
export function mergeNoteHits(
  base: SearchResultWord[],
  pages: SearchResultWord[],
  rows: SearchResultWord[],
): SearchResultWord[] {
  return [...[...base, ...pages].sort(compareResults).slice(0, 50), ...rows];
}
