import { describe, expect, test } from 'vitest';
import { baseText, headword, parseFurigana } from './furigana';

describe('parseFurigana', () => {
  test('kanji run with reading becomes a ruby segment', () => {
    expect(parseFurigana('日本（にほん）に来た')).toEqual([
      { base: '日本', ruby: 'にほん' },
      { base: 'に来た' },
    ]);
  });
  test('multiple readings in one sentence', () => {
    expect(parseFurigana('全部（ぜんぶ）食（た）べた')).toEqual([
      { base: '全部', ruby: 'ぜんぶ' },
      { base: '食', ruby: 'た' },
      { base: 'べた' },
    ]);
  });
  test('non-kana parenthetical is left as plain text', () => {
    expect(parseFurigana('て form（Te Form）')).toEqual([{ base: 'て form（Te Form）' }]);
  });
  test('text without furigana passes through', () => {
    expect(parseFurigana('ただのテキスト')).toEqual([{ base: 'ただのテキスト' }]);
  });
});

describe('parseFurigana — word-level readings', () => {
  test('okurigana on both sides: ruby only over the kanji', () =>
    expect(parseFurigana('お母さん（おかあさん）')).toEqual([{ base: 'お' }, { base: '母', ruby: 'かあ' }, { base: 'さん' }]));
  test('kana between kanji', () =>
    expect(parseFurigana('食べ物（たべもの）')).toEqual([{ base: '食', ruby: 'た' }, { base: 'べ' }, { base: '物', ruby: 'もの' }]));
  test('reading covers only the last word of a longer run', () =>
    expect(parseFurigana('今の上司（じょうし）は')).toEqual([{ base: '今の' }, { base: '上司', ruby: 'じょうし' }, { base: 'は' }]));
  test('a particle that also occurs in the reading does not widen the match', () =>
    expect(parseFurigana('私の物（もの）')).toEqual([{ base: '私の' }, { base: '物', ruby: 'もの' }]));
  test('longest matching suffix wins', () =>
    expect(parseFurigana('その食べ物（たべもの）')).toEqual([{ base: 'その' }, { base: '食', ruby: 'た' }, { base: 'べ' }, { base: '物', ruby: 'もの' }]));
  test('punctuation ends the run', () =>
    expect(parseFurigana('あるので、出（で）られない')).toEqual([{ base: 'あるので、' }, { base: '出', ruby: 'で' }, { base: 'られない' }]));
  test('digits count as kanji', () =>
    expect(parseFurigana('3日（みっか）まで')).toEqual([{ base: '3日', ruby: 'みっか' }, { base: 'まで' }]));
  test('kana-only run and non-kana parentheses are left alone', () => {
    expect(parseFurigana('ありがとう（ありがとう）')).toEqual([{ base: 'ありがとう（ありがとう）' }]);
    expect(parseFurigana('ネコ (cat)（English）')).toEqual([{ base: 'ネコ (cat)（English）' }]);
  });
});

describe('baseText and headword (list row and detail header agree; final review M6)', () => {
  test('baseText drops a term’s own furigana and leaves other text alone', () => {
    expect(baseText('上手（じょうず）')).toBe('上手');
    expect(baseText('母')).toBe('母');
    expect(baseText('勉強（べんきょう（する））')).toBe('勉強（べんきょう（する））');
  });
  test('a clean inline reading gives the bare term and that reading', () =>
    expect(headword('上手（じょうず）', null, 9)).toEqual({ base: '上手', reading: 'じょうず', long: false }));
  test('a given reading wins; a reading that only repeats the term is dropped', () => {
    expect(headword('上手（じょうず）', 'じょうず', 9)).toEqual({ base: '上手', reading: 'じょうず', long: false });
    expect(headword('そう', 'そう', 9).reading).toBeNull();
  });
  test('nested parentheses are left as they are, with no derived reading', () =>
    expect(headword('勉強（べんきょう（する））', null, 9)).toEqual({ base: '勉強（べんきょう（する））', reading: null, long: true }));
  test('a long term derives no reading from its furigana', () =>
    expect(headword('困った時（とき）はお母さんに行きます', null, 9)).toEqual({ base: '困った時はお母さんに行きます', reading: null, long: true }));
});
