import { describe, expect, test } from 'vitest';
import { formatLine, placeEntries, UnsettledError } from './place.js';
import type { Decision, Dictionary, SourceEntry } from './types.js';

const dict: Dictionary = {
  dictionaryForms: (polite) => ({ 食べます: [{ term: '食べる', reading: 'たべる' }], 吸います: [{ term: '吸う', reading: 'すう' }],
    かけます: [{ term: 'かける', reading: null }], あいます: [{ term: 'あう', reading: null }], 借ります: [{ term: '借りる', reading: 'かりる' }, { term: '借る', reading: 'かる' }] }[polite] ?? []),
  isSuruNoun: (noun) => noun === '勉強' || noun === 'コピー',
};
const e = (id: [number, number], kanji: string | null, kana: string, en: string, edition = [1, 2]): SourceEntry => ({ id, edition, kanji, kana, en });
const lines = (entries: SourceEntry[], decisions: Decision[] = []) => placeEntries(entries, decisions, dict).flatMap((p) => ('lines' in p ? p.lines.map(formatLine) : []));
const problems = (entries: SourceEntry[], decisions: Decision[] = []) => {
  try {
    placeEntries(entries, decisions, dict);
  } catch (err) {
    return (err as UnsettledError).problems;
  }
  return [];
};

test.each([
  [e([2, 10], '新聞', 'しんぶん', 'newspaper'), '新聞（しんぶん） - newspaper'],
  [e([7, 1], null, 'ナイフ', 'knife'), 'ナイフ - knife'],
  [e([6, 1], '食べます', 'たべます', 'eat'), '食べる（たべる） - eat'],
  [e([6, 3], '吸います［たばこを～］', 'すいます［たばこを～］', 'smoke [a cigarette]'), '吸う（［たばこを～］すう） - smoke [a cigarette]'],
  [e([7, 9], null, 'かけます［電話を～］', 'make [a telephone call]'), '［電話を～］かける - make [a telephone call]'],
  [e([36, 1], 'あいます［事故に～］', 'あいます［じこに～］', 'encounter [an accident]'), '［事故に～］あう - encounter [an accident]'],
  [e([14, 2], null, 'コピーします［書類を～］', 'copy [documents]'), '［書類を～］コピーする - copy [documents]'],
  [e([4, 7], '勉強します', 'べんきょうします', 'study'), '勉強する（べんきょうする） - study'],
  [e([14, 1], null, 'コピーします', 'copy'), 'コピーする - copy'],
  [e([8, 2], '親切［な］', 'しんせつ［な］', 'kind'), '親切（しんせつ［な］） - kind'],
  [e([8, 1], null, 'ハンサム［な］', 'handsome'), 'ハンサム［な］ - handsome'],
  [e([3, 40], '［お］国', '［お］くに', 'country'), '国（［お］くに） - country'],
  [e([1, 18], '－歳', '－さい', '－ years old'), '～歳（～さい） - － years old'],
  [e([9, 30], '細かい お金', 'こまかい おかね', 'small change'), '細かいお金（こまかいおかね） - small change'],
  [e([2, 4], null, 'この ～', 'this ～'), 'この～ - this ～'],
])('%o → %s', (entry, line) => expect(lines([entry])).toEqual([line]));

test('a kana verb settled by a decisions form carries its note on the term', () =>
  expect(lines([e([29, 3], null, 'つきます［電気が～］', '[a light] come on')], [{ id: [29, 3], source: 'つきます［電気が～］', form: { term: 'つく', reading: null } }]))
    .toEqual(['［電気が～］つく - [a light] come on']));

test('a sentence is not imported, a first-edition-only entry is not placed at all', () => {
  const placed = placeEntries([e([1, 30], null, 'はじめまして。', 'How do you do?'), e([1, 42], null, 'わたしたち', 'we', [1])], [], dict);
  expect(placed.map((p) => p.where)).toEqual(['not imported']);
});

test('the decisions table: left out, a form, lines, a meaning', () => {
  const placed = placeEntries(
    [e([8, 59], '富士山', 'ふじさん', 'Mt. Fuji'), e([7, 6], '借ります', 'かります', 'borrow'), e([1, 17], null, 'だれ（どなた）', 'who'), e([21, 19], '放送', 'ほうそう', '[commodity] prices')],
    [{ id: [8, 59], source: '富士山', leftOut: 'name' }, { id: [7, 6], source: '借ります', form: { term: '借りる', reading: 'かりる' } },
     { id: [1, 17], source: 'だれ（どなた）', lines: [{ term: 'だれ', reading: null }, { term: 'どなた', reading: null }] }, { id: [21, 19], source: '放送', gloss: 'broadcasting' }],
    dict,
  );
  expect(placed.map((p) => [p.where, 'lines' in p ? p.lines.map(formatLine) : []])).toEqual([
    ['left out', ['富士山（ふじさん） - Mt. Fuji']],
    ['vocabulary', ['借りる（かりる） - borrow']],
    ['vocabulary', ['だれ - who', 'どなた - who']],
    ['vocabulary', ['放送（ほうそう） - broadcasting']],
  ]);
});

test('every unsettled entry and every stray row is reported together', () => {
  const entries = [e([7, 6], '借ります', 'かります', 'borrow'), e([9, 1], 'わかります', 'わかります', 'understand'), e([1, 17], null, 'だれ（どなた）', 'who'), e([8, 59], '富士山', 'ふじさん', 'Mt. Fuji')];
  const rows: Decision[] = [{ id: [8, 59], source: '富士', leftOut: 'name' }, { id: [50, 99], source: 'ない', leftOut: 'name' }];
  expect(() => placeEntries(entries, rows, dict)).toThrow(UnsettledError);
  const found = problems(entries, rows);
  expect(found).toHaveLength(5);   // two proven forms; no form; irregular shape; source differs; no such entry
  expect(found).toContain('[8, 59] 富士: the source now has 富士山');
});

describe('rows and shapes', () => {
  test('a row for a sentence or for a first-edition-only entry is a problem', () => {
    expect(problems(
      [e([1, 30], null, 'はじめまして。', 'How do you do?'), e([1, 42], null, 'わたしたち', 'we', [1])],
      [{ id: [1, 30], source: 'はじめまして。', gloss: 'hello' }, { id: [1, 42], source: 'わたしたち', gloss: 'us' }],
    )).toHaveLength(2);
  });

  test.each([
    e([1, 1], null, '暑い、熱い', 'hot'),
    e([1, 2], null, 'いい（よい）', 'good'),
    e([1, 3], null, '夫／主人', 'husband'),
    e([1, 4], 'CD', 'シーディー', 'CD'),
    e([1, 5], 'ＡＴＭ', 'エーティーエム', 'ATM'),
    e([1, 6], '国', 'くに（こく）', 'country'),
    e([1, 7], 'ー個', 'ーこ', 'pieces'),
  ])('an irregular shape needs lines: %o', (entry) => expect(problems([entry])).toHaveLength(1));

  test('a bracket group before the end of a verb is a problem, unless the form holds it', () => {
    const entry = e([9, 2], null, '［～を］おねがいします', 'please');
    expect(problems([entry])).toHaveLength(1);
    expect(lines([entry], [{ id: [9, 2], source: '［～を］おねがいします', form: { term: '［～を］おねがいする', reading: null } }])).toEqual(['［～を］おねがいする - please']);
  });

  test('the dictionary gets the ます form without spaces, groups or the textbook dash', () => {
    const asked: [string, string][] = [];
    placeEntries([e([6, 3], '－を 吸います［たばこを～］', '－を すいます［たばこを～］', 'smoke')], [], {
      ...dict,
      dictionaryForms: (polite, politeReading) => {
        asked.push([polite, politeReading]);
        return [{ term: '吸う', reading: 'すう' }];
      },
    });
    expect(asked).toEqual([['～を吸います', '～をすいます']]);
  });

  test('a line of the table keeps its own meaning, even beside the row meaning', () => {
    expect(lines(
      [e([1, 17], null, 'だれ（どなた）', 'who')],
      [{ id: [1, 17], source: 'だれ（どなた）', gloss: 'who?', lines: [{ term: 'だれ', reading: null }, { term: 'どなた', reading: null, gloss: 'who (polite)' }] }],
    )).toEqual(['だれ - who?', 'どなた - who (polite)']);
  });
});
