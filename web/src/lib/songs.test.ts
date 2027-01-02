import { expect, test } from 'vitest';
import type { SongSummary } from '../types';
import { filterSongs, songsCount } from './songs';

const song = (p: Partial<SongSummary> = {}): SongSummary => ({
  slug: 'song-a', file: 'songs/a.md', title: '雨の日', titleRuby: '雨（あめ）の日（ひ）', titleReading: 'あめのひ',
  artist: 'うたう人（ひと）', lineCount: 3, wordCount: 4, ...p,
});

test('filterSongs: by title, title reading or artist; kana and letter case folded', () => {
  const list = [song(), song({ slug: 'song-b', title: 'Blue Sky', titleRuby: 'Blue Sky', titleReading: null, artist: 'ソラ' })];
  const f = (q: string) => filterSongs(list, q).map((s) => s.slug);
  expect(f('')).toEqual(['song-a', 'song-b']);
  expect(f('  ')).toEqual(['song-a', 'song-b']);
  expect(f('雨')).toEqual(['song-a']);
  expect(f('あめの')).toEqual(['song-a']);
  expect(f('アメ')).toEqual(['song-a']);
  expect(f('うたう人')).toEqual(['song-a']); // the artist without its readings
  expect(f('blue sky')).toEqual(['song-b']);
  expect(f('そら')).toEqual(['song-b']);
  expect(f('あめ の ひ')).toEqual(['song-a']); // spaces in the query
  expect(f('bluesky')).toEqual(['song-b']); // spaces in the title
  expect(f('ｱﾒ')).toEqual(['song-a']); // half-width kana
  expect(f('ＢＬＵＥ')).toEqual(['song-b']); // full-width letters
  expect(f('zzz')).toEqual([]);
});

test('songsCount', () => {
  expect(songsCount(1, 1, false)).toBe('1 song');
  expect(songsCount(3, 3, false)).toBe('3 songs');
  expect(songsCount(0, 0, false)).toBe('0 songs');
  expect(songsCount(3, 2, true)).toBe('2 of 3');
});
