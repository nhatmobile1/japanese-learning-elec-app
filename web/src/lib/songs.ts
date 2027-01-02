/** Pure helpers for the Songs list. */
import type { SongSummary } from '../types';
import { baseText } from './furigana';

/** What typed text is compared by: width, letter case, katakana and spaces make no difference. */
function fold(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/\s+/g, '');
}

/** The songs whose title, title reading or artist holds the query; an empty query keeps every song. */
export function filterSongs(songs: SongSummary[], q: string): SongSummary[] {
  const needle = fold(q);
  return songs.filter((s) =>
    [s.title, s.titleReading ?? '', baseText(s.artist ?? '')].some((text) => fold(text).includes(needle)),
  );
}

export function songsCount(total: number, shown: number, searching: boolean): string {
  const num = (n: number): string => n.toLocaleString('en-US');
  if (searching) return `${num(shown)} of ${num(total)}`;
  return total === 1 ? '1 song' : `${num(total)} songs`;
}
