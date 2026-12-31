import { describe, expect, test } from 'vitest';
import { parseBToken, parseExamples, selectLinks } from './examples.js';
import { EXAMPLES_TEXT } from '../../../tests/dictFixture.js';

const catLink = { headword: '猫', reading: null, seq: null, sense: null, form: null, checked: false };
const catPair = (n: number, ja: string) => ({ jaId: n, enId: n, ja, en: 'cat' });

describe('parseBToken', () => {
  test('reads each optional part of a word', () => {
    expect(parseBToken('彼(かれ)[01]')).toEqual({ headword: '彼', reading: 'かれ', seq: null, sense: 1, form: null, checked: false });
    expect(parseBToken('奇麗{きれいな}')).toMatchObject({ headword: '奇麗', form: 'きれいな', reading: null });
    expect(parseBToken('テレビ(#1000100)')).toMatchObject({ headword: 'テレビ', reading: null, seq: 1000100 });
    expect(parseBToken('紙(かみ)~')).toMatchObject({ headword: '紙', reading: 'かみ', checked: true });
  });

  test('ignores a "|digit" suffix', () => {
    expect(parseBToken('は|1')).toMatchObject({ headword: 'は' });
  });

  test('returns null for an empty token', () => {
    expect(parseBToken('')).toBeNull();
  });
});

describe('parseExamples', () => {
  test('reads each A: and B: line pair', () => {
    const all = parseExamples(EXAMPLES_TEXT);
    expect(all).toHaveLength(7);
    expect(all[0].pair).toEqual({ jaId: 100001, enId: 200001, ja: 'きれいなタオルは引き出しにありますよ。', en: 'The clean towels are in the drawer.' });
    expect(all[0].links.map((l) => l.headword)).toEqual(['奇麗', 'タオル', 'は', '引き出し', 'に', '有る', 'よ']);
  });

  test('skips a pair without ids and a B: line without an A: line', () => {
    const text = 'B: 犬\nA: 猫だ。\tA cat.\nB: 猫\nA: 鳥だ。\tA bird.#ID=1_2\nB: 鳥\nB: 魚\n';
    const all = parseExamples(text);
    expect(all.map((e) => e.pair.jaId)).toEqual([1]);
    expect(all[0].links.map((l) => l.headword)).toEqual(['鳥']);
  });

  test('reads Windows line endings the same way', () => {
    expect(parseExamples(EXAMPLES_TEXT.replaceAll('\n', '\r\n'))).toEqual(parseExamples(EXAMPLES_TEXT));
  });
});

describe('selectLinks', () => {
  const all = parseExamples(EXAMPLES_TEXT);

  test('keeps three per word: checked first, then shorter, then earlier', () => {
    const top = selectLinks(all, false);
    const ids = (hw: string) => top.links.filter((l) => l.headword === hw && l.reading === null && l.seq === null).map((l) => top.pairs[l.pair].jaId);
    expect(ids('引き出し')).toEqual([100001, 100002, 100004]);
    expect(top.pairs).toHaveLength(7);
  });

  test('keeps every link when asked to', () => {
    expect(selectLinks(all, true).links.filter((l) => l.headword === '引き出し')).toHaveLength(4);
  });

  test('returns only the pairs a kept link points to', () => {
    const five = [1, 2, 3, 4, 5].map((n) => ({ pair: catPair(n, '猫'.repeat(n)), links: [catLink] }));
    expect(selectLinks(five, false).pairs.map((p) => p.jaId)).toEqual([1, 2, 3]);
  });

  test('counts a sentence in code points', () => {
    const two = [{ pair: catPair(1, '猫猫猫'), links: [catLink] }, { pair: catPair(2, '𠮟𠮟'), links: [catLink] }];
    const top = selectLinks(two, false);
    expect(top.links.map((l) => top.pairs[l.pair].jaId)).toEqual([2, 1]);
  });

  test('groups by headword, reading and entry number together', () => {
    const links = [catLink, { ...catLink, reading: 'ねこ' }, { ...catLink, seq: 1000000 }];
    const four = [1, 2, 3, 4].map((n) => ({ pair: catPair(n, '猫'), links }));
    expect(selectLinks(four, false).links).toHaveLength(9);
  });

  test('counts a sentence once for a word it uses twice, keeping the checked use', () => {
    const twice = [{ pair: catPair(1, '猫と猫'), links: [catLink, { ...catLink, checked: true }] }];
    expect(selectLinks(twice, false).links).toEqual([{ ...catLink, checked: true, pair: 0 }]);
  });

  test('keeps every use of a word in a sentence when asked for all of them', () => {
    const twice = [{ pair: catPair(1, '猫と猫'), links: [catLink, { ...catLink, checked: true }] }];
    expect(selectLinks(twice, true).links).toEqual([{ ...catLink, checked: true, pair: 0 }, { ...catLink, pair: 0 }]);
    const senses = [{ pair: catPair(1, '猫と猫'), links: [{ ...catLink, sense: 2 }, { ...catLink, sense: 1 }] }];
    expect(selectLinks(senses, true).links.map((l) => l.sense)).toEqual([2, 1]);
  });
});
