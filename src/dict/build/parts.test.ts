import { describe, expect, test } from 'vitest';
import { decodeEucJp } from './io.js';
import { STAND_INS, combineParts, jis212, parseKrad, parseRadk } from './parts.js';
import { KRAD_TEXT, RADK_TEXT, encodeEucJp } from '../../../tests/dictFixture.js';

describe('EUC-JP sources', () => {
  test('decodes a KRADFILE line', () => {
    expect(decodeEucJp(Buffer.from('b5d9203a20b2bd20ccda', 'hex'))).toBe('休 : 化 木');
  });

  test('gets the fixture text back through the test encoder', () => {
    expect(decodeEucJp(encodeEucJp(KRAD_TEXT))).toBe(KRAD_TEXT);
    expect(decodeEucJp(encodeEucJp(RADK_TEXT))).toBe(RADK_TEXT);
  });
});

describe('stand-in parts', () => {
  test('lists the 22 stand-ins', () => {
    expect(Object.keys(STAND_INS)).toHaveLength(22);
    expect(STAND_INS).toMatchObject({ 化: '亻', 个: '𠆢', 并: '丷', 乞: '𠂉', 尚: '⺌', 艾: '艹', 邦: '阝', 阡: '阝', 老: '耂' });
  });

  test('agrees with the JIS X 0212 codes RADKFILE gives', () => {
    const coded = { 刈: '3331', 込: '6134', 忙: '3D38', 扎: '3F37', 汁: '4653', 犯: '4A6D', 杰: '4944', 礼: '504B', 疔: '4D46', 禹: '5072', 初: '5C33', 買: '5474', 滴: '3557' };
    for (const [ch, code] of Object.entries(coded)) expect(jis212(code)).toBe(STAND_INS[ch]);
  });

  test('has no character for a mark that is not a code', () => {
    expect(jis212('js01')).toBeNull();
  });
});

describe('combineParts', () => {
  const p = combineParts(parseKrad(KRAD_TEXT), parseRadk(RADK_TEXT));

  test('gives each kanji its parts as written and as displayed', () => {
    expect(p.kanjiParts.size).toBe(6);
    expect(p.kanjiParts.get('休')).toEqual([{ written: '化', display: '亻' }, { written: '木', display: '木' }]);
    expect(p.kanjiParts.get('限')).toEqual([{ written: '阡', display: '阝' }, { written: '艮', display: '艮' }, { written: '邦', display: '阝' }]);
  });

  test('gives each part its display and stroke count', () => {
    expect(p.parts.size).toBe(35);
    expect(p.parts.get('化')).toEqual({ display: '亻', strokes: 2 });
    expect(p.parts.get('滴')).toEqual({ display: '啇', strokes: 11 });
  });

  test('fails on a marked part that has no stand-in', () => {
    expect(() => combineParts(new Map(), parseRadk('$ 丸 3 js99\n丸\n'))).toThrow(/unknown stand-in 丸/);
  });
});
