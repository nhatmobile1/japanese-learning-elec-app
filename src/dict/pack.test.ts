import { beforeAll, describe, expect, test } from 'vitest';
import { parseJmdict } from './build/jmdict.js';
import { parseKanjidic } from './build/kanji.js';
import { packEntry, packKanji, unpackEntry, unpackKanji } from './pack.js';
import type { DictEntry, KanjiRecord } from './types.js';
import { JMDICT_XML, KANJIDIC_XML } from '../../tests/dictFixture.js';

const one = async function* (s: string) { yield s; };

/** Every field of the types filled. */
const FULL_ENTRY: DictEntry = {
  seq: 9000001,
  kanji: [{ text: '表', info: ['rK'], pri: ['ichi1'] }],
  readings: [{ text: 'おもて', info: ['ok'], pri: ['news1'], restr: ['表'], noKanji: true }],
  senses: [{
    pos: ['n'], stagk: ['表'], stagr: ['おもて'], gloss: [{ text: 'front' }, { text: 'the front side', type: 'expl' }],
    field: ['food'], misc: ['uk'], dial: ['ksb'], info: ['a note'], xref: ['裏'], ant: ['裏'],
    lsource: [{ lang: 'dut', text: 'voorkant', type: 'part', wasei: true }],
  }],
};

const FULL_KANJI: KanjiRecord = {
  literal: '表',
  codepoints: [{ type: 'ucs', value: '8868' }],
  radicals: [{ type: 'classical', value: '145' }],
  grade: 3, strokes: [8, 9], freq: 100, jlpt: 2,
  variants: [{ type: 'jis208', value: '1-41-29' }],
  radNames: ['ころも'],
  dicRefs: [
    { type: 'moro', value: '34119', vol: '10', page: '0229' },
    { type: 'busy_people', value: '2.1', page: '12' },
    { type: 'nelson_c', value: '4228' },
  ],
  queryCodes: [{ type: 'skip', value: '2-3-5', misclass: 'posn' }, { type: 'deroo', value: '1234' }],
  groups: [
    {
      readings: [{ type: 'ja_on', value: 'ヒョウ', onType: 'kan', status: 'jy' }, { type: 'ja_kun', value: 'おもて', status: 'jy' }],
      meanings: [{ lang: 'en', value: 'surface' }, { lang: 'fr', value: 'surface' }],
    },
    { readings: [{ type: 'pinyin', value: 'biao3' }], meanings: [{ lang: 'es', value: 'tabla' }] },
  ],
  nanori: ['おも'],
};

/** Where a stored empty list, `false` or `null` sits; a `null` before a present tuple value is allowed. */
function redundant(value: unknown, at = '$'): string[] {
  if (value === false || value === null) return [at];
  if (Array.isArray(value)) {
    if (value.length === 0 || value.at(-1) === null) return [at];
    return value.flatMap((item, i) => (item === null ? [] : redundant(item, `${at}[${i}]`)));
  }
  if (typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, item]) => redundant(item, `${at}.${key}`));
}

let entries: DictEntry[];
let kanji: KanjiRecord[];

beforeAll(async () => {
  entries = [];
  kanji = [];
  await parseJmdict(one(JMDICT_XML), (e) => entries.push(e));
  await parseKanjidic(one(KANJIDIC_XML), (k) => kanji.push(k));
});

describe('packEntry', () => {
  test('gives back every fixture entry', () => {
    expect(entries).toHaveLength(17);
    for (const e of entries) expect(unpackEntry(e.seq, packEntry(e))).toEqual(e);
  });

  test('gives back an entry with every field filled', () => {
    expect(unpackEntry(FULL_ENTRY.seq, packEntry(FULL_ENTRY))).toEqual(FULL_ENTRY);
  });

  test('leaves out the number, empty values and the object around an untyped gloss', () => {
    expect(packEntry(entries.find((e) => e.seq === 1000100)!)).toBe(
      '{"readings":[{"text":"テレビ","pri":["gai1"]}],"senses":[{"pos":["n"],"gloss":["television","TV"],"misc":["abbr"]}]}',
    );
    for (const e of entries) expect(redundant(JSON.parse(packEntry(e)))).toEqual([]);
  });
});

describe('packKanji', () => {
  test('gives back every fixture kanji', () => {
    expect(kanji).toHaveLength(6);
    for (const k of kanji) expect(unpackKanji(k.literal, packKanji(k))).toEqual(k);
  });

  test('gives back a kanji with every field filled', () => {
    expect(unpackKanji(FULL_KANJI.literal, packKanji(FULL_KANJI))).toEqual(FULL_KANJI);
  });

  test('writes small records as tuples without the literal or empty values', () => {
    const rest = JSON.parse(packKanji(kanji.find((k) => k.literal === '休')!));
    expect(rest).not.toHaveProperty('literal');
    expect(rest.queryCodes).toEqual([['skip', '1-2-4']]);
    expect(rest.groups[0].meanings).toEqual([['en', 'rest'], ['en', 'day off']]);
    for (const k of [...kanji, FULL_KANJI]) expect(redundant(JSON.parse(packKanji(k)))).toEqual([]);
  });
});
