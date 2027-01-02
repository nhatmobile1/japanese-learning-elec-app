import { expect, test } from 'vitest';
import { SONG } from '../../tests/songVault.js';
import { parseSong } from './parseSong.js';

const song = (body: string) => parseSong(body, 'rainy-day.md');
const lyrics = (...lines: string[]) => song(['> [!quote]+ Lyrics', ...lines].join('\n')).stanzas;
const plain = (ja: string) => ({ ja, en: null });

test('title, its reading and the artist', () => {
  expect(song(SONG)).toMatchObject({
    title: '雨の日', titleRuby: '雨（あめ）の日（ひ）', titleReading: 'あめのひ', artist: 'うたう人（ひと）',
  });
});

test('no heading: the file name is the title; no frontmatter: no artist (Review Focus 3)', () => {
  expect(parseSong('> [!quote]\n> - あ', '花火.md')).toMatchObject({ title: '花火', titleRuby: '花火', titleReading: null, artist: null });
  expect(song('---\nartist: "Some Band"\n---\n').artist).toBe('Some Band');
  expect(song('---\nartist:\n---\n').artist).toBeNull();
  expect(song('# 雨の日（ひ）')).toMatchObject({ title: '雨の日', titleReading: null }); // 雨 has no reading
  expect(song('# First\n\n# Second').title).toBe('First');
});

test('the sheet: lines as typed, English split off, a stanza break at the bare > line', () => {
  expect(song(SONG).stanzas).toEqual([
    [
      { ja: '雨（あめ）が　ふーうって　いるよ', en: 'The rain is falling' },
      { ja: 'まど の　そとを見ている', en: 'I am looking out of the window' },
    ],
    [{ ja: 'かさ を　わすーれた', en: 'I forgot my umbrella' }],
  ]);
});

test('sung text is kept character for character', () => {
  expect(lyrics('> -   あ  い　　う - x')[0][0]).toEqual({ ja: 'あ  い　　う', en: 'x' });
  expect(lyrics('> - *あ*　い - x')[0][0].ja).toBe('*あ*　い');
});

test('only the first separator splits, and ー never does (Review Focus 1)', () => {
  expect(lyrics('> - ふーうって　いるよ')[0][0]).toEqual(plain('ふーうって　いるよ'));
  expect(lyrics('> - かさ を - I forgot - again')[0][0]).toEqual({ ja: 'かさ を', en: 'I forgot - again' });
  expect(lyrics('> - 私（わたし）- me')[0][0]).toEqual({ ja: '私（わたし）', en: 'me' });
  expect(lyrics('> - あ - ')[0][0]).toEqual(plain('あ'));
});

test('stanza breaks (Review Focus 2)', () => {
  const two = [[plain('あ')], [plain('い')]];
  expect(lyrics('> - あ', '>', '>', '> - い')).toEqual(two);              // several bare lines: one break
  expect(lyrics('>', '> - あ', '', '> - い', '>')).toEqual(two);           // a blank line breaks too; no empty stanza
  expect(lyrics('> - あ', '', '> [!quote] Chorus', '> - い')).toEqual(two); // a further callout
  expect(song('\uFEFF> [!quote]\r\n> - あ\r\n>\r\n> - い\r\n').stanzas).toEqual(two);
});

test('what cannot be read is reported, not shown', () => {
  const r = song(['> [!quote]', '> - あ', '>     - nested', '> stray text', '', '> [!note]', '> - い', '', 'text', '> - う'].join('\n'));
  expect(r.stanzas).toEqual([[plain('あ')]]);
  expect(r.entries).toEqual([]);
  expect(r.unparsed).toEqual([
    { line: 3, text: '>     - nested', reason: 'nested bullet in lyrics' },
    { line: 4, text: '> stray text', reason: 'non-bullet line in callout' },
    { line: 7, text: '> - い', reason: 'bullet in unknown callout' },
    { line: 10, text: '> - う', reason: 'bullet outside any callout' },
  ]);
});

test('a sheet indented the same amount throughout keeps every line; only a deeper bullet is nested', () => {
  const r = song(['> [!quote]', '>     - あ', '>     - い', '>         - deeper', '>     - う'].join('\n'));
  expect(r.stanzas).toEqual([[plain('あ'), plain('い'), plain('う')]]);
  expect(r.unparsed).toEqual([{ line: 4, text: '>         - deeper', reason: 'nested bullet in lyrics' }]);
  // Each lyrics callout is judged against its own first bullet.
  const two = song(['> [!quote]', '>     - あ', '', '> [!quote]', '> - い', '>     - deeper'].join('\n'));
  expect(two.stanzas).toEqual([[plain('あ')], [plain('い')]]);
  expect(two.unparsed.map((u) => u.line)).toEqual([6]);
});

test('the words: vocabulary and grammar lines as in a lesson, nested examples included', () => {
  const { entries, unparsed } = song(SONG);
  expect(unparsed).toEqual([]);
  expect(entries.map((e) => [e.term, e.reading, e.gloss, e.kind, e.line])).toEqual([
    ['雨', 'あま', 'rain (as sung)', 'vocab', 15],
    ['忘れる', 'わすれる', 'to forget', 'vocab', 16],
    ['流れる', 'ながれる', 'to drift', 'vocab', 18],
    ['〜ている', null, 'is doing', 'grammar', 21],
  ]);
  const all = entries.flatMap((e) => [e, ...e.children]);
  expect(all.every((e) => e.sourceType === 'song' && e.sourceRef === '雨の日' && e.section === null)).toBe(true);
  expect(entries[1].children.map((c) => [c.raw, c.kind, c.line])).toEqual([['かさを忘（わす）れた - I forgot my umbrella', 'vocab', 17]]);
});

test('lyrics only, words only, nothing at all (Review Focus 3)', () => {
  expect(song('> [!quote]\n> - あ').entries).toEqual([]);
  expect(song('> [!example]\n> - 雨（あめ）- rain').stanzas).toEqual([]);
  expect(song('')).toMatchObject({ title: 'rainy-day', artist: null, stanzas: [], entries: [], unparsed: [] });
});
