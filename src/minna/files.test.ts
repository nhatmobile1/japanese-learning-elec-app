import { describe, expect, test } from 'vitest';
import { parseTextbookFile } from '../parser/parseTextbookFile.js';
import { indexPage, lessonFile, readBack } from './files.js';
import type { Line } from './types.js';

const eat: Line = { term: '食べる', reading: 'たべる', gloss: 'eat' };
const drink: Line = { term: '飲む', reading: 'のむ', gloss: 'drink' };
const store: Line = { term: '大阪デパート', reading: 'おおさかデパート', gloss: 'a fictitious department store' };

const LESSON_6 = `---
tags: [japanese, vocabulary, minna, minna-l06]
textbook: Minna no Nihongo
chapter: L6
entry_count: 2
---

# Minna no Nihongo Lesson 6 — Vocabulary

[[minna|← Minna no Nihongo index]] · 2 words

---

> [!example]+ Vocabulary (2)
> -   食べる（たべる） - eat
> -   飲む（のむ） - drink

> [!note]- Left out of the app (1)
> -   大阪デパート（おおさかデパート） - a fictitious department store
`;

test('a lesson file, and the app reads back its vocabulary only', () => {
  expect(lessonFile(6, [eat, drink], [store])).toBe(LESSON_6);
  expect(readBack(LESSON_6, 6, [eat, drink])).toEqual([]);
});

test('nothing left out: the file ends after the vocabulary; one word is singular', () => {
  const content = lessonFile(12, [eat], []);
  expect(content.endsWith('> [!example]+ Vocabulary (1)\n> -   食べる（たべる） - eat\n')).toBe(true);
  expect(content).toContain('[[minna|← Minna no Nihongo index]] · 1 word\n');
  expect(content).toContain('chapter: L12\n');
});

test('no vocabulary at all: an empty callout', () => {
  const content = lessonFile(3, [], []);
  expect(content.endsWith('> [!example]+ Vocabulary (0)\n')).toBe(true);
  expect(readBack(content, 3, [])).toEqual([]);
});

test('a katakana reading and a ［…］ group read back as the app stores them', () => {
  const lines: Line[] = [
    { term: '大阪城', reading: 'オオサカじょう', gloss: 'Osaka Castle' },
    { term: '吸う', reading: '［たばこを～］すう', gloss: 'smoke [a cigarette]' },
    { term: 'ナイフ', reading: null, gloss: 'knife' },
  ];
  expect(readBack(lessonFile(6, lines, []), 6, lines)).toEqual([]);
});

describe('readBack finds', () => {
  const problemsOf = (line: Line, content = lessonFile(6, [line], []), lesson = 6) => readBack(content, lesson, [line]);

  test('digits in a reading, which the app does not take for a reading', () => {
    const line = { term: '２、３日', reading: '２、３にち', gloss: 'two or three days' };
    const problems = problemsOf(line);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems[0]).toContain('Lesson 6');
    expect(problems[0]).toContain('２、３日');
  });

  test('a reading that differs and nothing else: kanji and katakana, the katakana kept', () => {
    const problems = problemsOf({ term: '紙テープ', reading: 'かみテープ', gloss: 'paper tape' });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('reading is');
    expect(problems[0]).not.toContain('term is');
  });

  test('a kana word with a reading', () => {
    const problems = problemsOf({ term: 'コピーする', reading: '［書類を～］コピーする', gloss: 'copy [documents]' });
    expect(problems).toEqual([expect.stringContaining('a kana word carries a reading')]);
  });

  test.each<Line>([
    { term: '［電話を～］かける', reading: null, gloss: 'make [a telephone call]' },
    { term: '吸う', reading: '［たばこを～］すう', gloss: 'smoke [a cigarette]' },
  ])('no problem with a note in its right place: $term', (line) => expect(problemsOf(line)).toEqual([]));

  test('a broken separator', () => {
    const line = { term: 'ナイフ', reading: null, gloss: 'knife - a tool' };
    const content = lessonFile(6, [line], []).replace('ナイフ - knife - a tool', 'ナイフ- knife');
    expect(problemsOf(line, content).length).toBeGreaterThan(0);
  });

  test('the wrong lesson', () => {
    expect(problemsOf(eat, lessonFile(6, [eat], []), 7).length).toBeGreaterThan(0);
  });

  test('a line missing, a line too many, and lines out of order', () => {
    expect(readBack(lessonFile(6, [eat], []), 6, [eat, drink]).length).toBeGreaterThan(0);
    expect(readBack(lessonFile(6, [eat, drink], []), 6, [eat]).length).toBeGreaterThan(0);
    expect(readBack(lessonFile(6, [drink, eat], []), 6, [eat, drink]).length).toBeGreaterThan(0);
  });

  test('a line the app cannot parse', () => {
    const content = lessonFile(6, [eat], []) + '> not a bullet\n';
    expect(readBack(content, 6, [eat])).toEqual([expect.stringContaining('not a bullet')]);
  });
});

test('the index page: a link per lesson, the total, both books', () => {
  const page = indexPage([{ lesson: 6, words: 2 }, { lesson: 25, words: 3 }, { lesson: 26, words: 4 }], '1.1.2');
  expect(page.match(/\[\[[^\]]*\]\]/g)).toEqual(['[[minna-l06\\|Lesson 6]]', '[[minna-l25\\|Lesson 25]]', '[[minna-l26\\|Lesson 26]]']);
  expect(page).toContain('9 words from MinnaNoDS 1.1.2, second-edition entries.');
  expect(page).toContain('tags: [japanese, vocabulary, minna, moc]\ntextbook: Minna no Nihongo\n---\n');
  expect(page).not.toContain('chapter:');
  const at = (text: string) => page.indexOf(text);
  expect(at('Book I')).toBeGreaterThan(-1);
  expect(at('Book I')).toBeLessThan(at('[[minna-l06'));
  expect(at('Book II')).toBeGreaterThan(at('[[minna-l25'));
  expect(at('Book II')).toBeLessThan(at('[[minna-l26'));
  expect(parseTextbookFile(page)).toEqual({ entries: [], unparsed: [] });
});
