import { expect, test } from 'vitest';
import type { NoteWord } from './notes.js';
import { run } from './run.js';
import type { Decision, Dictionary, Line, SourceEntry } from './types.js';

const dict: Dictionary = {
  dictionaryForms: (polite) => {
    if (polite === '食べます') return [{ term: '食べる', reading: 'たべる' }];
    return polite === 'あいます' ? [{ term: 'あう', reading: null }] : [];
  },
  isSuruNoun: () => false,
};
const e = (id: [number, number], kanji: string | null, kana: string, en: string, edition = [1, 2]): SourceEntry => ({ id, edition, kanji, kana, en });

const entries = [
  e([1, 1], '新聞', 'しんぶん', 'newspaper'),
  e([1, 2], '食べます', 'たべます', 'eat'),
  e([1, 3], null, 'はじめまして。', 'How do you do?'),
  e([2, 1], '富士山', 'ふじさん', 'Mt. Fuji'),
  e([2, 2], null, 'わたしたち', 'we', [1]),
  e([2, 3], null, 'わたし', 'I'),
];
const decisions: Decision[] = [{ id: [2, 1], source: '富士山', leftOut: 'name' }];
const notes: NoteWord[] = [{ term: '私', reading: 'わたし', occurrences: 3, seq: 1 }];
const matchOf = (line: Line) => ({ seq: line.term === 'わたし' ? 1 : null, ambiguous: false });
const options = { entries, decisions, dict, sourceVersion: '1.1.2', notes, matchOf };

test('the files and the report', () => {
  const { files, report } = run(options);
  expect(report).toEqual({
    sourceVersion: '1.1.2',
    secondEdition: 5,
    notImported: 1,
    leftOut: 1,
    vocabularyEntries: 3,
    vocabularyLines: 3,
    changedSpellings: [{ id: '2-3', from: 'わたし', to: '私' }],
    decided: ['2-1'],
    undecided: [],
    sharedSpellings: [],
    readBackProblems: [],
  });
  expect([...files.keys()].sort()).toEqual(['minna/minna-l01.md', 'minna/minna-l02.md', 'minna/minna.md']);
  expect(files.get('minna/minna-l01.md')).toContain('> -   新聞（しんぶん） - newspaper\n> -   食べる（たべる） - eat\n');
  expect(files.get('minna/minna-l02.md')).toContain('> -   私（わたし） - I\n');
  expect(files.get('minna/minna-l02.md')).toContain('> [!note]- Left out of the app (1)\n> -   富士山（ふじさん） - Mt. Fuji\n');
  expect(files.get('minna/minna.md')).toContain('3 words');
});

test('without the notes the textbook spelling stays', () => {
  const { files, report } = run({ ...options, notes: null });
  expect(report.changedSpellings).toEqual([]);
  expect(files.get('minna/minna-l02.md')).toContain('> -   わたし - I\n');
});

test('a lesson gets a file only for a second-edition entry, even one with no vocabulary', () => {
  const { files, report } = run({
    ...options,
    decisions: [],
    entries: [e([3, 1], null, 'どうも。', 'thanks'), e([4, 1], null, 'ペン', 'pen', [1])],
  });
  expect([...files.keys()].sort()).toEqual(['minna/minna-l03.md', 'minna/minna.md']);
  expect(files.get('minna/minna-l03.md')).toContain('> [!example]+ Vocabulary (0)\n');
  expect(report.readBackProblems).toEqual([]);
});

test('a kana line with a context note on its term is read back as written', () => {
  const { files, report } = run({
    ...options,
    entries: [e([7, 9], null, 'かけます［電話を～］', 'make [a telephone call]')],
    decisions: [{ id: [7, 9], source: 'かけます［電話を～］', form: { term: 'かける', reading: null } }],
  });
  expect(files.get('minna/minna-l07.md')).toContain('> -   ［電話を～］かける - make [a telephone call]\n');
  expect(report.readBackProblems).toEqual([]);
});

test('one entry with two lines, an undecided line, and one spelling with two readings', () => {
  const { report } = run({
    ...options,
    entries: [e([1, 1], null, 'だれ（どなた）', 'who'), e([1, 2], '方', 'かた', 'person'), e([2, 1], '方', 'ほう', 'direction'), e([2, 2], null, 'かた', 'shoulder')],
    decisions: [{ id: [1, 1], source: 'だれ（どなた）', lines: [{ term: 'だれ', reading: null }, { term: 'どなた', reading: null }] }],
    matchOf: (line) => ({ seq: null, ambiguous: line.term === '方' }),
  });
  expect(report.vocabularyEntries).toBe(4);
  expect(report.vocabularyLines).toBe(5);
  expect(report.undecided).toEqual(['1-2 方', '2-1 方']);
  expect(report.sharedSpellings).toEqual([{ spelling: '方', readings: ['かた', 'ほう'] }]);
});

test('a line the app would read differently is reported', () => {
  const { report } = run({
    ...options,
    entries: [e([5, 1], null, '２、３日', 'two or three days')],
    decisions: [{ id: [5, 1], source: '２、３日', lines: [{ term: '２、３日', reading: '２、３にち' }] }],
  });
  expect(report.readBackProblems).toEqual([expect.stringContaining('２、３日')]);
});

test('two lines of one entry keep both spellings of the book, whichever the notes have', () => {
  const warm = e([12, 8], '暖かい、温かい', 'あたたかい', 'warm');
  const warmRow: Decision = { id: [12, 8], source: '暖かい、温かい', lines: [{ term: '暖かい', reading: 'あたたかい' }, { term: '温かい', reading: 'あたたかい' }] };
  for (const noteTerm of ['暖かい', '温かい']) {
    const { files, report } = run({ entries: [warm], decisions: [warmRow], dict, sourceVersion: '1.1.2',
      notes: [{ term: noteTerm, reading: 'あたたかい', occurrences: 2, seq: 30 }], matchOf: () => ({ seq: 30, ambiguous: false }) });
    expect(files.get('minna/minna-l12.md')).toContain('> -   暖かい（あたたかい） - warm\n> -   温かい（あたたかい） - warm\n');
    expect(report.changedSpellings).toEqual([]);
  }
});

test('a row with keepSpelling keeps the spelling of the book', () => {
  const meet = e([36, 1], 'あいます［事故に～］', 'あいます［じこに～］', 'encounter [an accident]');
  const opts = { entries: [meet], dict, sourceVersion: '1.1.2', notes: [{ term: '会う', reading: 'あう', occurrences: 5, seq: 40 }], matchOf: () => ({ seq: 40, ambiguous: false }) };
  const kept = run({ ...opts, decisions: [{ id: [36, 1], source: 'あいます［事故に～］', keepSpelling: true }] });
  expect(kept.files.get('minna/minna-l36.md')).toContain('> -   ［事故に～］あう - encounter [an accident]\n');
  expect(kept.report.changedSpellings).toEqual([]);
  const taken = run({ ...opts, decisions: [] });
  expect(taken.files.get('minna/minna-l36.md')).toContain('> -   会う（［事故に～］あう） - encounter [an accident]\n');
  expect(taken.report.changedSpellings).toHaveLength(1);
});
