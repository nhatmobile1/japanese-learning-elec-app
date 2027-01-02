import { expect, test } from 'vitest';
import { DEFAULT_PREFS, readPrefs, resolveTheme, serializePref } from './prefs';

const store = (o: Record<string, string>) => (k: string) => o[k] ?? null;
test('empty storage → defaults', () => expect(readPrefs(store({}))).toEqual(DEFAULT_PREFS));
test('junk values fall back per key (Review Focus 3)', () =>
  expect(readPrefs(store({ palette: 'momiji', appearance: 'sepia', 'font.headword': 'comic', textSize: 'huge', sidebar: 'maybe', 'font.japanese': 'maru' })))
    .toEqual({ ...DEFAULT_PREFS, japanese: 'maru' }));
test('legacy theme migrates unless appearance is set', () => {
  expect(readPrefs(store({ theme: 'dark' })).appearance).toBe('dark');
  expect(readPrefs(store({ theme: 'light' })).appearance).toBe('light');
  expect(readPrefs(store({ theme: 'dark', appearance: 'auto' })).appearance).toBe('auto');
});
test('sidebar round-trips', () => expect(readPrefs(store({ sidebar: serializePref('sidebar', false) })).sidebar).toBe(false));
test('a throwing getter is an empty store', () =>
  expect(readPrefs(() => { throw new Error('denied'); })).toEqual(DEFAULT_PREFS));
test('resolveTheme', () => { expect(resolveTheme('auto', true)).toBe('dark'); expect(resolveTheme('auto', false)).toBe('light'); expect(resolveTheme('light', true)).toBe('light'); });
test('the English of a song is shown by default, and the choice round-trips', () => {
  expect(DEFAULT_PREFS.songEnglish).toBe(true);
  expect(readPrefs(store({ 'songs.english': serializePref('songEnglish', false) })).songEnglish).toBe(false);
  expect(readPrefs(store({ 'songs.english': 'maybe' })).songEnglish).toBe(true);
});
